import type { AcessoAoVivo } from "../server/openai-voz.server";

// Depois que a pessoa termina, o texto final costuma chegar em meio segundo.
const ESPERA_PELO_FINAL_MS = 8000;

export function emBase64(bloco: Int16Array) {
	const bytes = new Uint8Array(
		bloco.buffer,
		bloco.byteOffset,
		bloco.byteLength,
	);
	return btoa(String.fromCharCode(...bytes));
}

// Conversa com a transcrição ao vivo da OpenAI. O som pode chegar antes de a
// conexão abrir: ele espera na fila, e nenhuma palavra se perde.
export function criarAoVivo(aoEscrever: (texto: string) => void) {
	const fila: string[] = [];
	let resolver: (texto: string) => void;
	let rejeitar: (motivo: Error) => void;
	const final = new Promise<string>((sim, nao) => {
		resolver = sim;
		rejeitar = nao;
	});
	// Quem usa pode desistir antes de esperar pelo final.
	final.catch(() => {});
	let conexao: WebSocket | undefined;
	let texto = "";

	function mandar(evento: object) {
		const mensagem = JSON.stringify(evento);
		if (conexao?.readyState === WebSocket.OPEN) conexao.send(mensagem);
		else fila.push(mensagem);
	}

	function fechar(motivo = "encerrado") {
		rejeitar(new Error(motivo));
		conexao?.close();
	}

	return {
		conectar({ endereco, segredo }: AcessoAoVivo) {
			conexao = new WebSocket(endereco, [
				"realtime",
				`openai-insecure-api-key.${segredo}`,
			]);
			conexao.onopen = () => {
				for (const mensagem of fila.splice(0)) conexao?.send(mensagem);
			};
			conexao.onclose = ({ code }) => fechar(`conexão caiu: ${code}`);
			conexao.onmessage = ({ data }) => {
				const evento = JSON.parse(data);
				if (evento.type === "error") fechar(evento.error?.code ?? "erro");
				if (evento.type?.endsWith("input_audio_transcription.delta")) {
					texto += evento.delta;
					aoEscrever(texto.trim());
				}
				if (evento.type?.endsWith("input_audio_transcription.completed")) {
					resolver(evento.transcript.trim());
					conexao?.close();
				}
				if (evento.type?.endsWith("input_audio_transcription.failed")) {
					fechar(evento.error?.code ?? "não transcreveu");
				}
			};
		},

		enviar(bloco: Int16Array) {
			mandar({ type: "input_audio_buffer.append", audio: emBase64(bloco) });
		},

		// Avisa que a fala acabou e espera o texto completo.
		terminar() {
			mandar({ type: "input_audio_buffer.commit" });
			const limite = setTimeout(fechar, ESPERA_PELO_FINAL_MS, "demorou");
			return final.finally(() => clearTimeout(limite));
		},

		fechar,
	};
}
