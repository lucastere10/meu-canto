import { z } from "zod";
import { medir } from "./registro.server";

export const esquemaDeAcesso = z.object({
	OPENAI_API_KEY: z.string().trim().min(1),
	// Só muda nos testes, que usam um servidor simulado.
	OPENAI_BASE_URL: z
		.string()
		.optional()
		.transform((valor) => valor || "https://api.openai.com/v1"),
});

type Acesso = z.output<typeof esquemaDeAcesso>;

export type MotivoDeErro = "recusado" | "indisponivel" | "demorou" | "falhou";

export class ErroDaIA extends Error {
	constructor(
		readonly motivo: MotivoDeErro,
		mensagem: string,
		readonly code?: string,
	) {
		super(mensagem);
		this.name = "ErroDaIA";
	}
}

const SEM_CREDITO = ["insufficient_quota", "billing_hard_limit_reached"];

async function lerErro(resposta: Response) {
	const corpo = await resposta.json().catch(() => null);
	const { code, type, message } = corpo?.error ?? {};
	const texto = `OpenAI ${resposta.status}: ${message ?? "sem detalhes"}`;
	if (code === "moderation_blocked" || type === "image_generation_user_error") {
		return new ErroDaIA("recusado", texto, code ?? type);
	}
	if ([401, 403].includes(resposta.status) || SEM_CREDITO.includes(code)) {
		return new ErroDaIA("indisponivel", texto, code);
	}
	return new ErroDaIA("falhou", texto, code);
}

export type Tempos = { limite: number; pausa: number };

// Uma chamada à OpenAI, com tempo máximo e uma nova tentativa se a falha for
// passageira.
export async function chamarOpenAI(
	acesso: Acesso,
	caminho: string,
	corpo: FormData | ({ model: string } & Record<string, unknown>),
	{ limite, pausa }: Tempos,
): Promise<unknown> {
	const ehFormulario = corpo instanceof FormData;
	const conteudo = ehFormulario ? corpo : JSON.stringify(corpo);
	const modelo = ehFormulario ? String(corpo.get("model")) : corpo.model;
	const sinal = AbortSignal.timeout(limite);

	const tentar = () =>
		medir("openai", modelo, async () => {
			try {
				const resposta = await fetch(`${acesso.OPENAI_BASE_URL}${caminho}`, {
					method: "POST",
					headers: {
						authorization: `Bearer ${acesso.OPENAI_API_KEY}`,
						// No formulário, o próprio fetch preenche o tipo do conteúdo.
						...(!ehFormulario && { "content-type": "application/json" }),
					},
					body: conteudo,
					signal: sinal,
				});
				if (resposta.ok) return { dados: await resposta.json() };
				const passageiro = resposta.status === 429 || resposta.status >= 500;
				return { erro: await lerErro(resposta), passageiro };
			} catch (erro) {
				if (sinal.aborted) {
					throw new ErroDaIA("demorou", "OpenAI não respondeu a tempo");
				}
				throw erro;
			}
		});

	let tentativa = await tentar();
	// Falta de crédito também chega como 429, mas insistir não resolve.
	if (tentativa.passageiro && tentativa.erro.motivo === "falhou") {
		await Bun.sleep(pausa);
		tentativa = await tentar();
	}
	if (tentativa.erro) throw tentativa.erro;
	return tentativa.dados;
}
