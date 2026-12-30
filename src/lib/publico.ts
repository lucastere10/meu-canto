import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
	criarReceptorDeContato,
	type ResultadoDoContato,
} from "../server/contato.server";
import { type Contato, enviarContato } from "../server/email.server";
import { obterEnv } from "../server/env.server";

export const TAMANHO_DA_MENSAGEM = 2000;

let receber:
	| ((contato: Contato & { site: string }) => Promise<ResultadoDoContato>)
	| undefined;

export const enviarContatoFn = createServerFn({ method: "POST" })
	.validator(
		z.object({
			nome: z.string().trim().min(1).max(80),
			email: z.email().trim().max(200),
			mensagem: z.string().trim().min(1).max(TAMANHO_DA_MENSAGEM),
			site: z.string().max(200),
		}),
	)
	.handler(({ data }) => {
		if (!receber) {
			const env = obterEnv();
			const para = env.EMAIL_DE_CONTATO;
			receber = criarReceptorDeContato(
				para ? (contato) => enviarContato(env, para, contato) : null,
			);
		}
		return receber(data);
	});

// O link só aparece na página quando o endereço está no .env.
export const lerPortfolioFn = createServerFn({ method: "GET" }).handler(
	() => obterEnv().ENDERECO_DO_PORTFOLIO ?? null,
);
