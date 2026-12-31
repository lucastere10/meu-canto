import { and, asc, desc, eq, isNotNull, isNull, lt, sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type { Armazenamento } from "./armazenamento.server";
import type * as esquema from "./db/esquema.server";
import { ambientes, geracoes, imagens, mensagens } from "./db/esquema.server";
import { registrar } from "./registro.server";

// Aceita tanto o Postgres real quanto o usado nos testes.
export type Banco = PgDatabase<PgQueryResultHKT, typeof esquema>;

export const TOTAL_DE_PADROES = 6;
const UM_DIA = 24 * 60 * 60 * 1000;

const doUsuario = (ambienteId: string, usuarioId: string) =>
	and(eq(ambientes.id, ambienteId), eq(ambientes.usuarioId, usuarioId));

export async function listarAmbientes(banco: Banco, usuarioId: string) {
	const resumo = banco
		.selectDistinctOn([imagens.ambienteId], {
			ambienteId: imagens.ambienteId,
			capaId: sql<string>`${imagens.id}`.as("capa_id"),
			total:
				sql<number>`(count(*) over (partition by ${imagens.ambienteId}))::int`.as(
					"total",
				),
		})
		.from(imagens)
		.where(and(isNotNull(imagens.enviadaEm), isNull(imagens.geracaoId)))
		.orderBy(imagens.ambienteId, desc(imagens.criadoEm))
		.as("resumo");

	return banco
		.select({
			id: ambientes.id,
			nome: ambientes.nome,
			padrao: ambientes.padrao,
			capaId: resumo.capaId,
			totalDeFotos: sql<number>`coalesce(${resumo.total}, 0)`,
		})
		.from(ambientes)
		.leftJoin(resumo, eq(resumo.ambienteId, ambientes.id))
		.where(eq(ambientes.usuarioId, usuarioId))
		.orderBy(asc(ambientes.criadoEm));
}

export async function criarAmbiente(
	banco: Banco,
	usuarioId: string,
	nome: string,
) {
	const existentes = await banco
		.select({ padrao: ambientes.padrao })
		.from(ambientes)
		.where(eq(ambientes.usuarioId, usuarioId));

	// Usa o padrão menos repetido, para os ambientes ficarem fáceis de distinguir.
	const usos = Array.from(
		{ length: TOTAL_DE_PADROES },
		(_, padrao) =>
			existentes.filter((ambiente) => ambiente.padrao === padrao).length,
	);
	const padrao = usos.indexOf(Math.min(...usos));

	const [ambiente] = await banco
		.insert(ambientes)
		.values({ usuarioId, nome, padrao })
		.returning({ id: ambientes.id });
	return ambiente;
}

export async function obterAmbiente(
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
		.where(doUsuario(ambienteId, usuarioId));
	if (!ambiente) return null;

	const todas = await banco
		.select({
			id: imagens.id,
			largura: imagens.largura,
			altura: imagens.altura,
			criadoEm: imagens.criadoEm,
			favorita: imagens.favorita,
			geracaoId: imagens.geracaoId,
		})
		.from(imagens)
		.where(
			and(eq(imagens.ambienteId, ambienteId), isNotNull(imagens.enviadaEm)),
		)
		.orderBy(desc(imagens.criadoEm));
	const pedidos = await banco
		.select({
			id: geracoes.id,
			fotoId: geracoes.fotoId,
			status: geracoes.status,
		})
		.from(geracoes)
		.innerJoin(imagens, eq(imagens.id, geracoes.fotoId))
		.where(eq(imagens.ambienteId, ambienteId));

	const resumir = ({
		geracaoId: _,
		favorita: __,
		...imagem
	}: (typeof todas)[number]) => imagem;
	return {
		...ambiente,
		fotos: todas
			.filter((imagem) => imagem.geracaoId === null)
			.map((foto) => {
				const daFoto = pedidos.filter((pedido) => pedido.fotoId === foto.id);
				const ids = new Set(daFoto.map((pedido) => pedido.id));
				return {
					...resumir(foto),
					versoes: todas.filter(
						({ geracaoId }) => geracaoId !== null && ids.has(geracaoId),
					).length,
					emAndamento: daFoto.some(
						({ status }) => status === "pendente" || status === "gerando",
					),
				};
			}),
		favoritas: todas
			.filter((imagem) => imagem.favorita)
			.map((imagem) => ({
				...resumir(imagem),
				// A foto em que a versão nasceu, que é onde ela aparece.
				fotoId:
					pedidos.find(({ id }) => id === imagem.geracaoId)?.fotoId ??
					imagem.id,
			})),
	};
}

export async function renomearAmbiente(
	banco: Banco,
	usuarioId: string,
	ambienteId: string,
	nome: string,
) {
	const alterados = await banco
		.update(ambientes)
		.set({ nome })
		.where(doUsuario(ambienteId, usuarioId))
		.returning({ id: ambientes.id });
	return alterados.length > 0;
}

export async function excluirAmbiente(
	banco: Banco,
	armazenamento: Armazenamento,
	usuarioId: string,
	ambienteId: string,
) {
	if (!(await obterAmbiente(banco, usuarioId, ambienteId))) return false;

	// Inclui envios não confirmados: o arquivo deles pode já estar no bucket.
	const fotos = await banco
		.select({ id: imagens.id })
		.from(imagens)
		.where(eq(imagens.ambienteId, ambienteId));

	// Arquivos primeiro: se algo falhar, dá para tentar de novo sem deixar
	// fotos da casa esquecidas no bucket.
	await armazenamento.apagar(
		usuarioId,
		fotos.map((foto) => foto.id),
	);
	await banco.delete(ambientes).where(doUsuario(ambienteId, usuarioId));
	return true;
}

export async function iniciarEnvio(
	banco: Banco,
	armazenamento: Armazenamento,
	usuarioId: string,
	foto: { ambienteId: string; largura: number; altura: number },
) {
	if (!(await obterAmbiente(banco, usuarioId, foto.ambienteId))) return null;
	await limparEnviosAbandonados(
		banco,
		armazenamento,
		usuarioId,
		foto.ambienteId,
	);

	const [{ id }] = await banco
		.insert(imagens)
		.values(foto)
		.returning({ id: imagens.id });
	return {
		imagemId: id,
		urls: {
			original: armazenamento.urlDeEnvio(usuarioId, id, "original"),
			miniatura: armazenamento.urlDeEnvio(usuarioId, id, "miniatura"),
		},
	};
}

async function limparEnviosAbandonados(
	banco: Banco,
	armazenamento: Armazenamento,
	usuarioId: string,
	ambienteId: string,
) {
	const abandonadas = await banco
		.select({ id: imagens.id })
		.from(imagens)
		.where(
			and(
				eq(imagens.ambienteId, ambienteId),
				isNull(imagens.enviadaEm),
				lt(imagens.criadoEm, new Date(Date.now() - UM_DIA)),
			),
		);
	for (const { id } of abandonadas) {
		await armazenamento.apagar(usuarioId, [id]);
		await banco.delete(imagens).where(eq(imagens.id, id));
	}
}

async function fotoDoUsuario(
	banco: Banco,
	usuarioId: string,
	imagemId: string,
) {
	const [foto] = await banco
		.select({ id: imagens.id, geracaoId: imagens.geracaoId })
		.from(imagens)
		.innerJoin(ambientes, eq(ambientes.id, imagens.ambienteId))
		.where(and(eq(imagens.id, imagemId), eq(ambientes.usuarioId, usuarioId)));
	return foto ?? null;
}

export async function confirmarEnvio(
	banco: Banco,
	armazenamento: Armazenamento,
	usuarioId: string,
	imagemId: string,
) {
	if (!(await fotoDoUsuario(banco, usuarioId, imagemId))) return false;

	const [original, miniatura] = await Promise.all([
		armazenamento.ehJpegValido(usuarioId, imagemId, "original"),
		armazenamento.ehJpegValido(usuarioId, imagemId, "miniatura"),
	]);
	if (!original || !miniatura) {
		registrar.aviso("foto.recusada", { imagemId, original, miniatura });
		await excluirFoto(banco, armazenamento, usuarioId, imagemId);
		return false;
	}

	await banco
		.update(imagens)
		.set({ enviadaEm: new Date() })
		.where(eq(imagens.id, imagemId));
	return true;
}

export async function excluirFoto(
	banco: Banco,
	armazenamento: Armazenamento,
	usuarioId: string,
	imagemId: string,
) {
	const foto = await fotoDoUsuario(banco, usuarioId, imagemId);
	if (!foto) return false;

	// Excluir a foto original leva junto as versões criadas a partir dela.
	const versoes = await banco
		.select({ id: imagens.id })
		.from(imagens)
		.innerJoin(geracoes, eq(geracoes.id, imagens.geracaoId))
		.where(eq(geracoes.fotoId, imagemId));
	await armazenamento.apagar(usuarioId, [
		imagemId,
		...versoes.map((versao) => versao.id),
	]);
	// Sem a foto, as ideias sobre ela não apareceriam em lugar nenhum.
	await banco.delete(mensagens).where(eq(mensagens.fotoId, imagemId));
	await banco.delete(imagens).where(eq(imagens.id, imagemId));

	// Um pedido sem nenhuma opção restante não tem mais o que mostrar.
	if (foto.geracaoId) {
		const [irma] = await banco
			.select({ id: imagens.id })
			.from(imagens)
			.where(eq(imagens.geracaoId, foto.geracaoId))
			.limit(1);
		if (!irma)
			await banco.delete(geracoes).where(eq(geracoes.id, foto.geracaoId));
	}
	return true;
}
