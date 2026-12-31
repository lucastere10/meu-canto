import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { obterArmazenamento } from "../server/armazenamento.server";
import {
	iniciarPergunta,
	obterConversa,
	type ResultadoDaPergunta,
	repetirPergunta,
	responderPergunta,
} from "../server/conversa.server";
import { obterBanco } from "../server/db/conexao.server";
import { lerLimites } from "../server/limites.server";
import { obterIADeTexto } from "../server/openai-texto.server";
import { exigirUsuario } from "./sessao";

export const TAMANHO_DA_PERGUNTA = 600;

// Responde dentro do próprio pedido, que leva poucos segundos. A pergunta já
// está gravada: se o celular desconectar, a resposta aparece na volta.
async function responder(usuarioId: string, resultado: ResultadoDaPergunta) {
	const ia = obterIADeTexto();
	if (!resultado.ok || !ia) return resultado;
	await responderPergunta(
		obterBanco(),
		obterArmazenamento(),
		ia,
		usuarioId,
		resultado.mensagemId,
	);
	return resultado;
}

export const perguntarFn = createServerFn({ method: "POST" })
	.middleware([exigirUsuario])
	.validator(
		z.object({
			fotoId: z.uuid(),
			pergunta: z.string().trim().min(1).max(TAMANHO_DA_PERGUNTA),
		}),
	)
	.handler(async ({ context, data }) => {
		if (!obterIADeTexto()) {
			return { ok: false, motivo: "indisponivel" } as const;
		}
		return responder(
			context.usuarioId,
			await iniciarPergunta(
				obterBanco(),
				context.usuarioId,
				data,
				lerLimites(process.env).mensagens,
			),
		);
	});

export const repetirPerguntaFn = createServerFn({ method: "POST" })
	.middleware([exigirUsuario])
	.validator(z.object({ mensagemId: z.uuid() }))
	.handler(async ({ context, data }) => {
		if (!obterIADeTexto()) {
			return { ok: false, motivo: "indisponivel" } as const;
		}
		return responder(
			context.usuarioId,
			await repetirPergunta(
				obterBanco(),
				context.usuarioId,
				data.mensagemId,
				lerLimites(process.env).mensagens,
			),
		);
	});

export const obterConversaFn = createServerFn({ method: "GET" })
	.middleware([exigirUsuario])
	.validator(z.object({ ambienteId: z.string() }))
	.handler(async ({ context, data }) => {
		const id = z.uuid().safeParse(data.ambienteId);
		const conversa =
			id.success &&
			(await obterConversa(obterBanco(), context.usuarioId, id.data));
		if (!conversa) throw notFound();
		return conversa;
	});

export const consultaConversa = (ambienteId: string) =>
	queryOptions({
		queryKey: ["conversas", ambienteId],
		queryFn: () => obterConversaFn({ data: { ambienteId } }),
		refetchOnWindowFocus: "always",
		refetchInterval: ({ state }) =>
			state.data?.mensagens.some(({ status }) => status === "pendente")
				? 2000
				: false,
	});
