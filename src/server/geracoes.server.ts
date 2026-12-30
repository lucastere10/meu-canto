import {
	and,
	asc,
	desc,
	eq,
	inArray,
	isNotNull,
	isNull,
	lt,
	sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Banco } from "./ambientes.server";
import type { Armazenamento } from "./armazenamento.server";
import {
	ambientes,
	consumoMensal,
	geracoes,
	imagens,
} from "./db/esquema.server";
import {
	calcularTamanhoDaSaida,
	ErroDeGeracao,
	type Gerador,
	type MotivoDeErro,
} from "./openai.server";
import { anotar, anotarErro, registrar } from "./registro.server";

const EM_ANDAMENTO = ["pendente", "gerando"] as const;
// Um pouco além do tempo máximo de espera pela OpenAI.
const PARADO_APOS_MS = 5 * 60_000;
const LADO_DA_MINIATURA = 800;

export const estaEmAndamento = (status: string) =>
	(EM_ANDAMENTO as readonly string[]).includes(status);

const formatoDoMes = new Intl.DateTimeFormat("en-CA", {
	year: "numeric",
	month: "2-digit",
	timeZone: "America/Sao_Paulo",
});

const mesAtual = () => formatoDoMes.format(new Date());

// ---------------------------------------------------------------------------
// Limite mensal

// Uma única instrução, para dois pedidos ao mesmo tempo não passarem do limite.
async function reservarImagens(
	banco: Banco,
	usuarioId: string,
	mes: string,
	quantidade: number,
	limite: number,
) {
	if (quantidade > limite) return false;
	const reservadas = await banco
		.insert(consumoMensal)
		.values({ usuarioId, mes, imagens: quantidade })
		.onConflictDoUpdate({
			target: [consumoMensal.usuarioId, consumoMensal.mes],
			set: { imagens: sql`${consumoMensal.imagens} + ${quantidade}` },
			setWhere: sql`${consumoMensal.imagens} + ${quantidade} <= ${limite}`,
		})
		.returning({ imagens: consumoMensal.imagens });
	return reservadas.length > 0;
}

async function devolverImagens(
	banco: Banco,
	usuarioId: string,
	mes: string,
	quantidade: number,
) {
	await banco
		.update(consumoMensal)
		.set({
			imagens: sql`greatest(${consumoMensal.imagens} - ${quantidade}, 0)`,
		})
		.where(
			and(eq(consumoMensal.usuarioId, usuarioId), eq(consumoMensal.mes, mes)),
		);
}

// ---------------------------------------------------------------------------
// Pedir

export type ResultadoDoPedido =
	| { ok: true; geracaoId: string; fotoId: string }
	| { ok: false; motivo: "limite" | "nao_encontrada" };

export async function pedirGeracao(
	banco: Banco,
	usuarioId: string,
	entrada: { baseId: string; pedido: string },
	limites: { opcoes: number; mensal: number },
): Promise<ResultadoDoPedido> {
	const [base] = await banco
		.select({ id: imagens.id, fotoId: geracoes.fotoId })
		.from(imagens)
		.innerJoin(ambientes, eq(ambientes.id, imagens.ambienteId))
		.leftJoin(geracoes, eq(geracoes.id, imagens.geracaoId))
		.where(
			and(
				eq(imagens.id, entrada.baseId),
				eq(ambientes.usuarioId, usuarioId),
				isNotNull(imagens.enviadaEm),
			),
		);
	if (!base) return { ok: false, motivo: "nao_encontrada" };

	const mes = mesAtual();
	const { opcoes, mensal } = limites;
	if (!(await reservarImagens(banco, usuarioId, mes, opcoes, mensal))) {
		registrar.aviso("geracao.limite_atingido", { limite: mensal, mes });
		return { ok: false, motivo: "limite" };
	}

	const fotoId = base.fotoId ?? base.id;
	const [{ id }] = await banco
		.insert(geracoes)
		.values({ fotoId, baseId: base.id, pedido: entrada.pedido, opcoes, mes })
		.returning({ id: geracoes.id });
	return { ok: true, geracaoId: id, fotoId };
}

export async function repetirGeracao(
	banco: Banco,
	usuarioId: string,
	geracaoId: string,
	limiteMensal: number,
): Promise<ResultadoDoPedido> {
	const [geracao] = await banco
		.select({ fotoId: geracoes.fotoId, opcoes: geracoes.opcoes })
		.from(geracoes)
		.innerJoin(imagens, eq(imagens.id, geracoes.fotoId))
		.innerJoin(ambientes, eq(ambientes.id, imagens.ambienteId))
		.where(and(eq(geracoes.id, geracaoId), eq(ambientes.usuarioId, usuarioId)));
	if (!geracao) return { ok: false, motivo: "nao_encontrada" };

	const mes = mesAtual();
	const { opcoes, fotoId } = geracao;
	if (!(await reservarImagens(banco, usuarioId, mes, opcoes, limiteMensal))) {
		return { ok: false, motivo: "limite" };
	}
	const retomadas = await banco
		.update(geracoes)
		.set({ status: "pendente", erro: null, mes, atualizadoEm: new Date() })
		.where(and(eq(geracoes.id, geracaoId), eq(geracoes.status, "erro")))
		.returning({ id: geracoes.id });
	// Outro toque no botão já retomou este pedido.
	if (retomadas.length === 0) {
		await devolverImagens(banco, usuarioId, mes, opcoes);
	}
	return { ok: true, geracaoId, fotoId };
}

// ---------------------------------------------------------------------------
// Executar

export async function executarGeracao(
	banco: Banco,
	armazenamento: Armazenamento,
	gerar: Gerador,
	geracaoId: string,
) {
	// Só um processo passa daqui, mesmo que a fila entregue o pedido duas vezes.
	const [geracao] = await banco
		.update(geracoes)
		.set({ status: "gerando", atualizadoEm: new Date() })
		.where(and(eq(geracoes.id, geracaoId), eq(geracoes.status, "pendente")))
		.returning();
	if (!geracao) {
		anotar({ resultado: "já atendida" });
		return;
	}

	let dono: string | undefined;
	const salvas: string[] = [];
	try {
		const [foto] = await banco
			.select({
				usuarioId: ambientes.usuarioId,
				ambienteId: imagens.ambienteId,
				largura: imagens.largura,
				altura: imagens.altura,
			})
			.from(imagens)
			.innerJoin(ambientes, eq(ambientes.id, imagens.ambienteId))
			.where(eq(imagens.id, geracao.fotoId));
		const { usuarioId, ambienteId } = foto;
		dono = usuarioId;

		const baseId = geracao.baseId ?? geracao.fotoId;
		const fontes =
			baseId === geracao.fotoId ? [baseId] : [baseId, geracao.fotoId];
		const { imagens: geradas, custoMicrodolares } = await gerar({
			pedido: geracao.pedido,
			imagens: await Promise.all(
				fontes.map((id) => armazenamento.ler(usuarioId, id, "original")),
			),
			tamanho: calcularTamanhoDaSaida(foto.largura, foto.altura),
			opcoes: geracao.opcoes,
		});

		const novas = await Promise.all(
			geradas.map(async (original) => {
				const id = crypto.randomUUID();
				const { width, height } = await new Bun.Image(original).metadata();
				const miniatura = await new Bun.Image(original)
					.resize(Math.min(LADO_DA_MINIATURA, width))
					.jpeg({ quality: 82 })
					.bytes();
				salvas.push(id);
				await armazenamento.salvar(usuarioId, id, { original, miniatura });
				return { id, largura: width, altura: height };
			}),
		);

		await banco.transaction(async (tx) => {
			const concluidas = await tx
				.update(geracoes)
				.set({ status: "pronta", custoMicrodolares, atualizadoEm: new Date() })
				.where(and(eq(geracoes.id, geracaoId), eq(geracoes.status, "gerando")))
				.returning({ id: geracoes.id });
			if (concluidas.length === 0) {
				throw new ErroDeGeracao("demorou", "O pedido foi encerrado antes");
			}
			await tx.insert(imagens).values(
				novas.map((nova) => ({
					...nova,
					ambienteId,
					geracaoId,
					enviadaEm: new Date(),
				})),
			);
		});
		anotar({ resultado: "pronta", imagens: novas.length });
	} catch (erro) {
		const motivo = erro instanceof ErroDeGeracao ? erro.motivo : "falhou";
		anotar({ resultado: motivo });
		// Um pedido recusado não é defeito do app.
		if (motivo !== "recusado") anotarErro(erro);
		if (dono && salvas.length > 0) {
			await armazenamento.apagar(dono, salvas).catch(anotarErro);
		}
		await encerrarComErro(banco, [geracaoId], motivo);
	}
}

async function encerrarComErro(
	banco: Banco,
	ids: string[],
	motivo: MotivoDeErro,
	paradasAntesDe?: Date,
) {
	const encerradas = await banco
		.update(geracoes)
		.set({ status: "erro", erro: motivo, atualizadoEm: new Date() })
		.where(
			and(
				inArray(geracoes.id, ids),
				inArray(geracoes.status, [...EM_ANDAMENTO]),
				paradasAntesDe && lt(geracoes.atualizadoEm, paradasAntesDe),
			),
		)
		.returning({
			fotoId: geracoes.fotoId,
			mes: geracoes.mes,
			opcoes: geracoes.opcoes,
		});

	// Imagem que não saiu não conta no limite do mês.
	for (const { fotoId, mes, opcoes } of encerradas) {
		const [foto] = await banco
			.select({ usuarioId: ambientes.usuarioId })
			.from(imagens)
			.innerJoin(ambientes, eq(ambientes.id, imagens.ambienteId))
			.where(eq(imagens.id, fotoId));
		if (foto) await devolverImagens(banco, foto.usuarioId, mes, opcoes);
	}
	return encerradas.length;
}

// Se o servidor reiniciou no meio, ninguém mais vai concluir o pedido.
async function encerrarParadas(
	banco: Banco,
	lista: { id: string; status: string; atualizadoEm: Date }[],
) {
	const limite = new Date(Date.now() - PARADO_APOS_MS);
	const paradas = lista.filter(
		(geracao) =>
			estaEmAndamento(geracao.status) && geracao.atualizadoEm < limite,
	);
	if (paradas.length === 0) return false;
	registrar.aviso("geracao.parada", { quantidade: paradas.length });
	const ids = paradas.map((geracao) => geracao.id);
	return (await encerrarComErro(banco, ids, "demorou", limite)) > 0;
}

// ---------------------------------------------------------------------------
// Ver

export async function obterFoto(
	banco: Banco,
	usuarioId: string,
	fotoId: string,
) {
	const [foto] = await banco
		.select({
			id: imagens.id,
			largura: imagens.largura,
			altura: imagens.altura,
			criadoEm: imagens.criadoEm,
			ambiente: {
				id: ambientes.id,
				nome: ambientes.nome,
				padrao: ambientes.padrao,
			},
		})
		.from(imagens)
		.innerJoin(ambientes, eq(ambientes.id, imagens.ambienteId))
		.where(
			and(
				eq(imagens.id, fotoId),
				eq(ambientes.usuarioId, usuarioId),
				isNull(imagens.geracaoId),
				isNotNull(imagens.enviadaEm),
			),
		);
	if (!foto) return null;

	const listar = () =>
		banco
			.select({
				id: geracoes.id,
				pedido: geracoes.pedido,
				status: geracoes.status,
				erro: geracoes.erro,
				baseId: geracoes.baseId,
				criadoEm: geracoes.criadoEm,
				atualizadoEm: geracoes.atualizadoEm,
			})
			.from(geracoes)
			.where(eq(geracoes.fotoId, fotoId))
			.orderBy(desc(geracoes.criadoEm));

	let lista = await listar();
	if (await encerrarParadas(banco, lista)) lista = await listar();

	const versoes = lista.length
		? await banco
				.select({
					id: imagens.id,
					geracaoId: imagens.geracaoId,
					largura: imagens.largura,
					altura: imagens.altura,
					favorita: imagens.favorita,
				})
				.from(imagens)
				.innerJoin(geracoes, eq(geracoes.id, imagens.geracaoId))
				.where(eq(geracoes.fotoId, fotoId))
				.orderBy(asc(imagens.criadoEm), asc(imagens.id))
		: [];

	return {
		...foto,
		geracoes: lista.map(({ atualizadoEm: _, baseId, ...geracao }) => ({
			...geracao,
			ehAjuste: baseId !== fotoId,
			versoes: versoes.filter((versao) => versao.geracaoId === geracao.id),
		})),
	};
}

export async function obterVersao(
	banco: Banco,
	usuarioId: string,
	versaoId: string,
) {
	const foto = alias(imagens, "foto");
	const [versao] = await banco
		.select({
			id: imagens.id,
			largura: imagens.largura,
			altura: imagens.altura,
			favorita: imagens.favorita,
			criadoEm: imagens.criadoEm,
			pedido: geracoes.pedido,
			foto: { id: foto.id, largura: foto.largura, altura: foto.altura },
			ambiente: {
				id: ambientes.id,
				nome: ambientes.nome,
				padrao: ambientes.padrao,
			},
		})
		.from(imagens)
		.innerJoin(geracoes, eq(geracoes.id, imagens.geracaoId))
		.innerJoin(foto, eq(foto.id, geracoes.fotoId))
		.innerJoin(ambientes, eq(ambientes.id, imagens.ambienteId))
		.where(and(eq(imagens.id, versaoId), eq(ambientes.usuarioId, usuarioId)));
	return versao ?? null;
}

export async function marcarFavorita(
	banco: Banco,
	usuarioId: string,
	versaoId: string,
	favorita: boolean,
) {
	const alteradas = await banco
		.update(imagens)
		.set({ favorita })
		.where(
			and(
				eq(imagens.id, versaoId),
				isNotNull(imagens.geracaoId),
				inArray(
					imagens.ambienteId,
					banco
						.select({ id: ambientes.id })
						.from(ambientes)
						.where(eq(ambientes.usuarioId, usuarioId)),
				),
			),
		)
		.returning({ id: imagens.id });
	return alteradas.length > 0;
}
