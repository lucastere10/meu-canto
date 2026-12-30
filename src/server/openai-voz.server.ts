import { z } from "zod";
import {
	chamarOpenAI,
	esquemaDeAcesso,
	type Tempos,
} from "./openai-chamada.server";
import { anotar, registrar } from "./registro.server";

const MODELO = "gpt-transcribe";
// US$ 0,0045 por minuto.
const MICRODOLARES_POR_SEGUNDO = 75;

const CONTEXTO =
	"Uma pessoa conta, em português do Brasil, como quer decorar um cômodo da própria casa.";

const esquemaDaResposta = z.object({
	text: z.string(),
	usage: z.object({ seconds: z.number() }).optional().catch(undefined),
});

export type Transcrever = (audio: File) => Promise<string>;

export function criarTranscritor(
	acesso: z.output<typeof esquemaDeAcesso>,
	tempos: Tempos = { limite: 30_000, pausa: 1_000 },
): Transcrever {
	return async (audio) => {
		const corpo = new FormData();
		corpo.set("model", MODELO);
		corpo.set("file", audio, audio.name);
		corpo.set("prompt", CONTEXTO);
		corpo.append("languages[]", "pt");
		const { text, usage } = esquemaDaResposta.parse(
			await chamarOpenAI(acesso, "/audio/transcriptions", corpo, tempos),
		);
		const segundos = usage?.seconds ?? 0;
		anotar({
			modelo: MODELO,
			segundos,
			custo_usd: (segundos * MICRODOLARES_POR_SEGUNDO) / 1_000_000,
		});
		return text.trim();
	};
}

let transcrever: Transcrever | null | undefined;

// Devolve null quando falta a chave, para a tela avisar em vez de quebrar.
export function obterTranscritor() {
	if (transcrever === undefined) {
		const acesso = esquemaDeAcesso.safeParse(process.env);
		if (!acesso.success) registrar.erro("ditado.sem_configuracao");
		transcrever = acesso.success ? criarTranscritor(acesso.data) : null;
	}
	return transcrever;
}
