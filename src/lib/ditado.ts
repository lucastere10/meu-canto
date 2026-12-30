import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { obterBanco } from "../server/db/conexao.server";
import { abrirDitado, ditar } from "../server/ditado.server";
import { lerLimites } from "../server/limites.server";
import { obterIADeVoz } from "../server/openai-voz.server";
import { exigirUsuario } from "./sessao";

// Um minuto de fala fica bem abaixo disso, mesmo nos celulares que gravam em
// qualidade alta.
const TAMANHO_MAXIMO = 4 * 1024 * 1024;

// O formato vai no nome do arquivo: o Bun descarta o tipo ao ler o formulário, e
// é também pelo nome que a OpenAI o reconhece.
const NOME_ACEITO = /^fala\.(webm|mp4|ogg)$/;

export function embalarFala(fala: Blob) {
	const formato = fala.type.match(/^audio\/(\w+)/)?.[1];
	const dados = new FormData();
	dados.set("audio", fala, `fala.${formato}`);
	return dados;
}

const esquemaDoAudio = z
	.instanceof(File)
	.refine(({ size }) => size > 0 && size <= TAMANHO_MAXIMO)
	.refine(({ name }) => NOME_ACEITO.test(name));

export const lerAudio = (dados: unknown) =>
	esquemaDoAudio.parse(dados instanceof FormData ? dados.get("audio") : null);

export const abrirDitadoFn = createServerFn({ method: "POST" })
	.middleware([exigirUsuario])
	.handler(async ({ context }) => {
		const ia = obterIADeVoz();
		if (!ia) return { ok: false, motivo: "indisponivel" } as const;
		return abrirDitado(
			obterBanco(),
			ia,
			context.usuarioId,
			lerLimites(process.env).ditados,
		);
	});

export const ditarFn = createServerFn({ method: "POST" })
	.middleware([exigirUsuario])
	.validator((dados: FormData) => lerAudio(dados))
	.handler(async ({ context, data: audio }) => {
		const ia = obterIADeVoz();
		if (!ia) return { ok: false, motivo: "indisponivel" } as const;
		return ditar(
			obterBanco(),
			ia,
			context.usuarioId,
			audio,
			lerLimites(process.env).ditados,
		);
	});

// Continua o que já estava escrito, sem apagar nada.
export function juntarFala(atual: string, fala: string, limite: number) {
	const antes = atual.trim();
	const separador = !antes ? "" : /[.,;:!?…]$/.test(antes) ? " " : ". ";
	return `${antes}${separador}${fala}`.slice(0, limite);
}
