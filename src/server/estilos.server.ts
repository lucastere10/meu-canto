import { and, asc, eq } from "drizzle-orm";
import { acharPronto } from "../lib/estilos-prontos";
import type { Banco } from "./ambientes.server";
import { estilos } from "./db/esquema.server";

type Dados = { nome: string; descricao: string };

const doUsuario = (estiloId: string, usuarioId: string) =>
	and(eq(estilos.id, estiloId), eq(estilos.usuarioId, usuarioId));

const campos = {
	id: estilos.id,
	nome: estilos.nome,
	descricao: estilos.descricao,
};

export function listarEstilos(banco: Banco, usuarioId: string) {
	return banco
		.select(campos)
		.from(estilos)
		.where(eq(estilos.usuarioId, usuarioId))
		.orderBy(asc(estilos.criadoEm));
}

export async function obterEstilo(
	banco: Banco,
	usuarioId: string,
	estiloId: string,
) {
	const pronto = acharPronto(estiloId);
	if (pronto) return pronto;
	const [estilo] = await banco
		.select(campos)
		.from(estilos)
		.where(doUsuario(estiloId, usuarioId));
	return estilo ?? null;
}

export async function criarEstilo(
	banco: Banco,
	usuarioId: string,
	dados: Dados,
) {
	const [estilo] = await banco
		.insert(estilos)
		.values({ ...dados, usuarioId })
		.returning({ id: estilos.id });
	return estilo;
}

export async function mudarEstilo(
	banco: Banco,
	usuarioId: string,
	estiloId: string,
	dados: Dados,
) {
	const alterados = await banco
		.update(estilos)
		.set(dados)
		.where(doUsuario(estiloId, usuarioId))
		.returning({ id: estilos.id });
	return alterados.length > 0;
}

export async function excluirEstilo(
	banco: Banco,
	usuarioId: string,
	estiloId: string,
) {
	const excluidos = await banco
		.delete(estilos)
		.where(doUsuario(estiloId, usuarioId))
		.returning({ id: estilos.id });
	return excluidos.length > 0;
}
