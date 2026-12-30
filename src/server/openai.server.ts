import { z } from "zod";
import { anotar, medir } from "./registro.server";

const esquema = z.object({
	OPENAI_API_KEY: z.string().trim().min(1),
	// Só muda nos testes, que usam um servidor simulado.
	OPENAI_BASE_URL: z
		.string()
		.optional()
		.transform((valor) => valor || "https://api.openai.com/v1"),
	// Escolhido na comparação com fotos reais, em 29/12/2026.
	MODELO_DE_IMAGEM: z
		.string()
		.optional()
		.transform((valor) => valor || "gpt-image-2.6-flare"),
	QUALIDADE_DE_IMAGEM: z
		.enum(["", "low", "medium", "high", "xhigh", "max"])
		.optional()
		.transform((valor) => valor || "medium"),
});

export type ConfigDeImagem = z.output<typeof esquema>;

export function lerConfigDeImagem(
	origem: Record<string, string | undefined>,
): ConfigDeImagem {
	const resultado = esquema.safeParse(origem);
	if (resultado.success) return resultado.data;
	const campos = resultado.error.issues.map((issue) => issue.path.join("."));
	throw new Error(
		`Criação de imagens sem configuração. Confira no .env: ${campos.join(", ")}`,
	);
}

export type MotivoDeErro = "recusado" | "indisponivel" | "demorou" | "falhou";

export class ErroDeGeracao extends Error {
	constructor(
		readonly motivo: MotivoDeErro,
		mensagem: string,
		readonly code?: string,
	) {
		super(mensagem);
		this.name = "ErroDeGeracao";
	}
}

export type PedidoDeImagem = {
	pedido: string;
	// A primeira é a que muda. A segunda, se houver, é a foto original do cômodo.
	imagens: Uint8Array[];
	tamanho: { largura: number; altura: number };
	opcoes: number;
};

export type ImagensGeradas = {
	imagens: Uint8Array[];
	custoMicrodolares: number;
};

export type Gerador = (pedido: PedidoDeImagem) => Promise<ImagensGeradas>;

const LADO_MAIOR = 1536;
const MULTIPLO = 16;
const PIXELS_MINIMOS = 655_360;

// Mantém a proporção da foto, para o antes e o depois se encaixarem.
export function calcularTamanhoDaSaida(largura: number, altura: number) {
	// A API aceita proporções de até 3 para 1.
	const proporcao = Math.min(3, Math.max(1 / 3, largura / altura));
	const lado = Math.max(
		LADO_MAIOR,
		Math.sqrt(PIXELS_MINIMOS * Math.max(proporcao, 1 / proporcao)),
	);
	const ajustar = (valor: number) => Math.round(valor / MULTIPLO) * MULTIPLO;
	return proporcao >= 1
		? { largura: ajustar(lado), altura: ajustar(lado / proporcao) }
		: { largura: ajustar(lado * proporcao), altura: ajustar(lado) };
}

export function montarInstrucoes(pedido: string, ehAjuste: boolean) {
	return [
		ehAjuste
			? "A primeira imagem é uma versão editada da foto de um cômodo. Ajuste essa versão. A segunda imagem é a foto original do mesmo cômodo: use só como referência da arquitetura e das proporções, sem desfazer o que já mudou na primeira."
			: "Esta é a foto de um cômodo real, na casa de uma pessoa. Edite a foto conforme o pedido.",
		"Mantenha o mesmo enquadramento, a mesma perspectiva e a mesma arquitetura: paredes, janelas, portas, teto e tamanho do cômodo. Só mude um desses itens se o pedido falar dele.",
		"Mantenha os móveis e objetos que o pedido não cita. Mude apenas o necessário para o resultado ficar natural.",
		"O resultado deve parecer uma fotografia real, com luz coerente, sem textos, legendas ou marcas.",
		`Pedido da pessoa: ${pedido}`,
	].join("\n\n");
}

// Dólares por milhão de tokens equivalem a microdólares por token.
const PRECO = { textoDeEntrada: 5, imagemDeEntrada: 8, imagemDeSaida: 30 };

const esquemaDaResposta = z.object({
	data: z.array(z.object({ b64_json: z.string().min(1) })).min(1),
	usage: z
		.object({
			output_tokens: z.number(),
			input_tokens_details: z.object({
				image_tokens: z.number(),
				text_tokens: z.number(),
			}),
		})
		.optional(),
});

const SEM_CREDITO = ["insufficient_quota", "billing_hard_limit_reached"];

async function lerErro(resposta: Response) {
	const corpo = await resposta.json().catch(() => null);
	const { code, type, message } = corpo?.error ?? {};
	const texto = `OpenAI ${resposta.status}: ${message ?? "sem detalhes"}`;
	if (code === "moderation_blocked" || type === "image_generation_user_error") {
		return new ErroDeGeracao("recusado", texto, code ?? type);
	}
	if ([401, 403].includes(resposta.status) || SEM_CREDITO.includes(code)) {
		return new ErroDeGeracao("indisponivel", texto, code);
	}
	return new ErroDeGeracao("falhou", texto, code);
}

type Tempos = { limite: number; pausa: number };

export function criarGerador(
	config: ConfigDeImagem,
	tempos: Tempos = { limite: 4 * 60_000, pausa: 4_000 },
): Gerador {
	return async ({ pedido, imagens, tamanho, opcoes }) => {
		const corpo = JSON.stringify({
			model: config.MODELO_DE_IMAGEM,
			quality: config.QUALIDADE_DE_IMAGEM,
			prompt: montarInstrucoes(pedido, imagens.length > 1),
			images: imagens.map((imagem) => ({
				image_url: `data:image/jpeg;base64,${Buffer.from(imagem).toString("base64")}`,
			})),
			n: opcoes,
			size: `${tamanho.largura}x${tamanho.altura}`,
			output_format: "jpeg",
			output_compression: 90,
			// São fotos do interior da casa: a OpenAI não deve guardar a edição.
			store: false,
		});
		const sinal = AbortSignal.timeout(tempos.limite);

		const chamar = () =>
			medir("openai", config.MODELO_DE_IMAGEM, async () => {
				try {
					const resposta = await fetch(
						`${config.OPENAI_BASE_URL}/images/edits`,
						{
							method: "POST",
							headers: {
								authorization: `Bearer ${config.OPENAI_API_KEY}`,
								"content-type": "application/json",
							},
							body: corpo,
							signal: sinal,
						},
					);
					const passageiro = resposta.status === 429 || resposta.status >= 500;
					if (!resposta.ok) {
						return { erro: await lerErro(resposta), passageiro };
					}
					return { resposta: esquemaDaResposta.parse(await resposta.json()) };
				} catch (erro) {
					if (sinal.aborted) {
						throw new ErroDeGeracao("demorou", "OpenAI não respondeu a tempo");
					}
					throw erro;
				}
			});

		let tentativa = await chamar();
		// Falta de crédito também chega como 429, mas insistir não resolve.
		if (tentativa.passageiro && tentativa.erro.motivo === "falhou") {
			await Bun.sleep(tempos.pausa);
			tentativa = await chamar();
		}
		if (tentativa.erro) throw tentativa.erro;

		const { data, usage } = tentativa.resposta;
		const custoMicrodolares = usage
			? usage.input_tokens_details.text_tokens * PRECO.textoDeEntrada +
				usage.input_tokens_details.image_tokens * PRECO.imagemDeEntrada +
				usage.output_tokens * PRECO.imagemDeSaida
			: 0;
		anotar({
			modelo: config.MODELO_DE_IMAGEM,
			qualidade: config.QUALIDADE_DE_IMAGEM,
			custo_usd: custoMicrodolares / 1_000_000,
		});
		return {
			imagens: data.map(({ b64_json }) => Buffer.from(b64_json, "base64")),
			custoMicrodolares,
		};
	};
}
