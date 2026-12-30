import { queryOptions } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { obterArmazenamento } from "../server/armazenamento.server";
import { devolver, mesAtual, reservar } from "../server/consumo.server";
import { obterBanco } from "../server/db/conexao.server";
import {
	criarEstilo,
	excluirEstilo,
	listarEstilos,
	mudarEstilo,
} from "../server/estilos.server";
import { obterVersao } from "../server/geracoes.server";
import { lerLimites } from "../server/limites.server";
import { obterIADeTexto } from "../server/openai-texto.server";
import { anotarErro } from "../server/registro.server";
import { exigirUsuario } from "./sessao";

export const TAMANHO_DO_NOME_DO_ESTILO = 40;
export const TAMANHO_DA_DESCRICAO = 500;

const dadosDoEstilo = z.object({
	nome: z.string().trim().min(1).max(TAMANHO_DO_NOME_DO_ESTILO),
	descricao: z.string().trim().min(1).max(TAMANHO_DA_DESCRICAO),
});

export const listarEstilosFn = createServerFn({ method: "GET" })
	.middleware([exigirUsuario])
	.handler(({ context }) => listarEstilos(obterBanco(), context.usuarioId));

export const criarEstiloFn = createServerFn({ method: "POST" })
	.middleware([exigirUsuario])
	.validator(dadosDoEstilo)
	.handler(({ context, data }) =>
		criarEstilo(obterBanco(), context.usuarioId, data),
	);

export const mudarEstiloFn = createServerFn({ method: "POST" })
	.middleware([exigirUsuario])
	.validator(dadosDoEstilo.extend({ estiloId: z.uuid() }))
	.handler(({ context, data: { estiloId, ...dados } }) =>
		mudarEstilo(obterBanco(), context.usuarioId, estiloId, dados),
	);

export const excluirEstiloFn = createServerFn({ method: "POST" })
	.middleware([exigirUsuario])
	.validator(z.object({ estiloId: z.uuid() }))
	.handler(({ context, data }) =>
		excluirEstilo(obterBanco(), context.usuarioId, data.estiloId),
	);

// Olha uma versão de que a pessoa gostou e sugere nome e descrição. Se não der
// certo, devolve null e a pessoa escreve por conta própria.
export const descreverEstiloFn = createServerFn({ method: "POST" })
	.middleware([exigirUsuario])
	.validator(z.object({ versaoId: z.uuid() }))
	.handler(async ({ context: { usuarioId }, data }) => {
		const banco = obterBanco();
		const ia = obterIADeTexto();
		if (!ia || !(await obterVersao(banco, usuarioId, data.versaoId))) {
			return null;
		}
		const mes = mesAtual();
		const { mensagens } = lerLimites(process.env);
		if (!(await reservar(banco, usuarioId, mes, "mensagens", 1, mensagens))) {
			return null;
		}
		try {
			const { nome, descricao } = await ia.descreverEstilo(
				await obterArmazenamento().ler(usuarioId, data.versaoId, "miniatura"),
			);
			return {
				nome: nome.slice(0, TAMANHO_DO_NOME_DO_ESTILO),
				descricao: descricao.slice(0, TAMANHO_DA_DESCRICAO),
			};
		} catch (erro) {
			anotarErro(erro);
			await devolver(banco, usuarioId, mes, "mensagens", 1);
			return null;
		}
	});

export const consultaEstilos = queryOptions({
	queryKey: ["estilos"],
	queryFn: () => listarEstilosFn(),
});
