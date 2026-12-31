import { z } from "zod";
import {
	chamarOpenAI,
	esquemaDeAcesso,
	type Tempos,
} from "./openai-chamada.server";
import { anotar, registrar } from "./registro.server";

const MODELO = "gpt-transcribe";
const MODELO_AO_VIVO = "gpt-live-transcribe";
// US$ 0,0045 e US$ 0,017 por minuto.
const MICRODOLARES_POR_SEGUNDO = 75;
const MICRODOLARES_AO_VIVO = 283;

// Só para abrir a conexão. Depois de aberta, ela continua.
const VALIDADE_DO_SEGREDO_S = 60;

const CONTEXTO =
	"Uma pessoa conta, em português do Brasil, como quer decorar um cômodo da própria casa.";

// Palavras comuns em decoração, para não virarem outras parecidas.
const VOCABULARIO = [
	"luz",
	"luminária",
	"abajur",
	"cortina",
	"voal",
	"linho",
	"tapete",
	"manta",
	"almofada",
	"papel de parede",
	"rodapé",
	"aparador",
	"marcenaria",
	"MDF",
	"porcelanato",
	"tijolinho",
	"cimento queimado",
	"sanca",
];

const esquemaDaResposta = z.object({
	text: z.string(),
	usage: z.object({ seconds: z.number() }).optional().catch(undefined),
});

const esquemaDoSegredo = z.object({ value: z.string().min(1) });

// O que o celular precisa para falar direto com a OpenAI, sem ver a nossa chave.
export type AcessoAoVivo = { endereco: string; segredo: string };

export type IADeVoz = {
	transcrever: (audio: File) => Promise<string>;
	abrirAoVivo: () => Promise<AcessoAoVivo>;
};

export const custoAoVivo = (ms: number) =>
	(Math.ceil(ms / 1000) * MICRODOLARES_AO_VIVO) / 1_000_000;

export function criarIADeVoz(
	acesso: z.output<typeof esquemaDeAcesso>,
	tempos: Tempos = { limite: 30_000, pausa: 1_000 },
): IADeVoz {
	return {
		async transcrever(audio) {
			const corpo = new FormData();
			corpo.set("model", MODELO);
			corpo.set("file", audio, audio.name);
			corpo.set("prompt", CONTEXTO);
			corpo.append("languages[]", "pt");
			const { text, usage } = esquemaDaResposta.parse(
				await chamarOpenAI(
					acesso,
					"/audio/transcriptions",
					MODELO,
					corpo,
					tempos,
				),
			);
			const segundos = usage?.seconds ?? 0;
			anotar({
				modelo: MODELO,
				segundos,
				custo_usd: (segundos * MICRODOLARES_POR_SEGUNDO) / 1_000_000,
			});
			return text.trim();
		},

		async abrirAoVivo() {
			const { value } = esquemaDoSegredo.parse(
				await chamarOpenAI(
					acesso,
					"/realtime/client_secrets",
					MODELO_AO_VIVO,
					{
						expires_after: {
							anchor: "created_at",
							seconds: VALIDADE_DO_SEGREDO_S,
						},
						session: {
							type: "transcription",
							audio: {
								input: {
									format: { type: "audio/pcm", rate: 24_000 },
									turn_detection: null,
									transcription: {
										model: MODELO_AO_VIVO,
										prompt: CONTEXTO,
										keywords: VOCABULARIO,
										languages: ["pt"],
										// Mais apressado que isso, trocou "luz" por "blusa".
										delay: "high",
									},
								},
							},
						},
					},
					tempos,
				),
			);
			anotar({ modelo: MODELO_AO_VIVO });
			const endereco = new URL(`${acesso.OPENAI_BASE_URL}/realtime`);
			endereco.protocol = endereco.protocol === "http:" ? "ws:" : "wss:";
			endereco.searchParams.set("intent", "transcription");
			return { endereco: endereco.href, segredo: value };
		},
	};
}

let ia: IADeVoz | null | undefined;

// Devolve null quando falta a chave, para a tela avisar em vez de quebrar.
export function obterIADeVoz() {
	if (ia === undefined) {
		const acesso = esquemaDeAcesso.safeParse(process.env);
		if (!acesso.success) registrar.erro("ditado.sem_configuracao");
		ia = acesso.success ? criarIADeVoz(acesso.data) : null;
	}
	return ia;
}
