import { and, asc, desc, eq, isNotNull, isNull, lt } from "drizzle-orm";
import type { Banco } from "./ambientes.server";
import type { Armazenamento } from "./armazenamento.server";
import { devolver, mesAtual, reservar } from "./consumo.server";
import { ambientes, imagens, mensagens } from "./db/esquema.server";
import { listarEstilos } from "./estilos.server";
import { ErroDaIA } from "./openai-chamada.server";
import type { IADeTexto } from "./openai-texto.server";
import { anotar, anotarErro, registrar } from "./registro.server";

// Quantas perguntas anteriores a IA relê a cada resposta.
const MEMORIA = 10;
// Um pouco além do tempo máximo de espera pela OpenAI.
const PARADA_APOS_MS = 90_000;

export type ResultadoDaPergunta =
	| { ok: true; mensagemId: string }
	| { ok: false; motivo: "limite" | "nao_encontrada" };

export async function iniciarPergunta(
	banco: Banco,
	usuarioId: string,
	entrada: { fotoId: string; pergunta: string },
	limite: number,
): Promise<ResultadoDaPergunta> {
	const [foto] = await banco
		.select({ ambienteId: imagens.ambienteId })
		.from(imagens)
		.innerJoin(ambientes, eq(ambientes.id, imagens.ambienteId))
		.where(
			and(
				eq(imagens.id, entrada.fotoId),
				eq(ambientes.usuarioId, usuarioId),
				isNull(imagens.geracaoId),
				isNotNull(imagens.enviadaEm),
			),
		);
	if (!foto) return { ok: false, motivo: "nao_encontrada" };

	const mes = mesAtual();
	if (!(await reservar(banco, usuarioId, mes, "mensagens", 1, limite))) {
		registrar.aviso("conversa.limite_atingido", { limite, mes });
		return { ok: false, motivo: "limite" };
	}
	const [{ id }] = await banco
		.insert(mensagens)
		.values({ ...entrada, ambienteId: foto.ambienteId, mes })
		.returning({ id: mensagens.id });
	return { ok: true, mensagemId: id };
}

export async function repetirPergunta(
	banco: Banco,
	usuarioId: string,
	mensagemId: string,
	limite: number,
): Promise<ResultadoDaPergunta> {
	const [mensagem] = await banco
		.select({ id: mensagens.id })
		.from(mensagens)
		.innerJoin(ambientes, eq(ambientes.id, mensagens.ambienteId))
		.where(
			and(eq(mensagens.id, mensagemId), eq(ambientes.usuarioId, usuarioId)),
		);
	if (!mensagem) return { ok: false, motivo: "nao_encontrada" };

	const mes = mesAtual();
	if (!(await reservar(banco, usuarioId, mes, "mensagens", 1, limite))) {
		return { ok: false, motivo: "limite" };
	}
	const retomadas = await banco
		.update(mensagens)
		.set({ status: "pendente", erro: null, mes, atualizadoEm: new Date() })
		.where(and(eq(mensagens.id, mensagemId), eq(mensagens.status, "erro")))
		.returning({ id: mensagens.id });
	if (retomadas.length > 0) return { ok: true, mensagemId };
	// Outro toque no botão já retomou esta pergunta.
	await devolver(banco, usuarioId, mes, "mensagens", 1);
	return { ok: false, motivo: "nao_encontrada" };
}

export async function responderPergunta(
	banco: Banco,
	armazenamento: Armazenamento,
	ia: IADeTexto,
	usuarioId: string,
	mensagemId: string,
) {
	try {
		const [atual] = await banco
			.select({
				pergunta: mensagens.pergunta,
				fotoId: mensagens.fotoId,
				ambienteId: mensagens.ambienteId,
				criadoEm: mensagens.criadoEm,
				ambiente: ambientes.nome,
			})
			.from(mensagens)
			.innerJoin(ambientes, eq(ambientes.id, mensagens.ambienteId))
			.where(eq(mensagens.id, mensagemId));
		if (!atual?.fotoId) {
			throw new ErroDaIA("falhou", "A foto da conversa foi excluída");
		}

		const [anteriores, estilos, foto] = await Promise.all([
			banco
				.select({
					pergunta: mensagens.pergunta,
					resposta: mensagens.resposta,
					ideias: mensagens.ideias,
				})
				.from(mensagens)
				.where(
					and(
						eq(mensagens.ambienteId, atual.ambienteId),
						eq(mensagens.status, "pronta"),
						lt(mensagens.criadoEm, atual.criadoEm),
					),
				)
				.orderBy(desc(mensagens.criadoEm))
				.limit(MEMORIA),
			listarEstilos(banco, usuarioId),
			armazenamento.ler(usuarioId, atual.fotoId, "miniatura"),
		]);

		const { resposta, ideias, custoMicrodolares } = await ia.conversar({
			ambiente: atual.ambiente,
			estilos,
			historico: anteriores
				.reverse()
				.map((turno) => ({ ...turno, resposta: turno.resposta ?? "" })),
			foto,
			pergunta: atual.pergunta,
		});
		await banco
			.update(mensagens)
			.set({
				status: "pronta",
				resposta,
				ideias,
				custoMicrodolares,
				atualizadoEm: new Date(),
			})
			.where(
				and(eq(mensagens.id, mensagemId), eq(mensagens.status, "pendente")),
			);
		anotar({ ideias: ideias.length });
	} catch (erro) {
		const motivo = erro instanceof ErroDaIA ? erro.motivo : "falhou";
		anotar({ resultado: motivo });
		if (motivo !== "recusado") anotarErro(erro);
		await encerrarComErro(banco, usuarioId, mensagemId, motivo);
	}
}

async function encerrarComErro(
	banco: Banco,
	usuarioId: string,
	mensagemId: string,
	motivo: ErroDaIA["motivo"],
) {
	const encerradas = await banco
		.update(mensagens)
		.set({ status: "erro", erro: motivo, atualizadoEm: new Date() })
		.where(and(eq(mensagens.id, mensagemId), eq(mensagens.status, "pendente")))
		.returning({ mes: mensagens.mes });
	for (const { mes } of encerradas) {
		await devolver(banco, usuarioId, mes, "mensagens", 1);
	}
}

export async function obterConversa(
	banco: Banco,
	usuarioId: string,
	ambienteId: string,
) {
	const [ambiente] = await banco
		.select({
			id: ambientes.id,
			nome: ambientes.nome,
			padrao: ambientes.padrao,
		})
		.from(ambientes)
		.where(
			and(eq(ambientes.id, ambienteId), eq(ambientes.usuarioId, usuarioId)),
		);
	if (!ambiente) return null;

	const listar = () =>
		banco
			.select({
				id: mensagens.id,
				fotoId: mensagens.fotoId,
				pergunta: mensagens.pergunta,
				resposta: mensagens.resposta,
				ideias: mensagens.ideias,
				status: mensagens.status,
				erro: mensagens.erro,
				atualizadoEm: mensagens.atualizadoEm,
			})
			.from(mensagens)
			.where(eq(mensagens.ambienteId, ambienteId))
			.orderBy(asc(mensagens.criadoEm));

	const [fotos, lidas] = await Promise.all([
		banco
			.select({ id: imagens.id, criadoEm: imagens.criadoEm })
			.from(imagens)
			.where(
				and(
					eq(imagens.ambienteId, ambienteId),
					isNull(imagens.geracaoId),
					isNotNull(imagens.enviadaEm),
				),
			)
			.orderBy(desc(imagens.criadoEm)),
		listar(),
	]);

	// Se o servidor reiniciou no meio, ninguém mais vai responder.
	const limite = Date.now() - PARADA_APOS_MS;
	const paradas = lidas.filter(
		({ status, atualizadoEm }) =>
			status === "pendente" && atualizadoEm.getTime() < limite,
	);
	for (const { id } of paradas) {
		await encerrarComErro(banco, usuarioId, id, "demorou");
	}
	const lista = paradas.length > 0 ? await listar() : lidas;

	return {
		ambiente,
		fotos,
		mensagens: lista.map(({ atualizadoEm: _, ...mensagem }) => mensagem),
	};
}
