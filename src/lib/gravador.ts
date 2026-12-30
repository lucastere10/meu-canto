import { mensagemDe, relatar } from "./telemetria";

export const DURACAO_MAXIMA_MS = 60_000;

// Abaixo disso não dá tempo de dizer nada: foi só um toque sem querer.
const DURACAO_MINIMA_MS = 500;
// Pico do som, de 0 a 1. Uma voz baixa passa fácil; um microfone mudo, não.
const PICO_DE_VOZ = 0.02;

const FORMATOS = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg"];

export type MotivoSemMicrofone = "sem_suporte" | "negado" | "sem_microfone";

export class SemMicrofone extends Error {
	constructor(readonly motivo: MotivoSemMicrofone) {
		super(motivo);
		this.name = "SemMicrofone";
	}
}

export type Gravacao = {
	inicio: number;
	// O volume agora, de 0 a 1.
	nivel: () => number;
	parar: () => void;
	// Chega quando a gravação para, por escolha da pessoa, pelo tempo ou porque
	// o celular tomou o microfone. É null se nada foi dito.
	fala: Promise<Blob | null>;
};

function recusar(motivo: MotivoSemMicrofone, erro: unknown): never {
	relatar("ditado.falhou", {
		etapa: motivo,
		// Fora de casa isso não acontece: o navegador só libera com HTTPS.
		mensagem: window.isSecureContext
			? mensagemDe(erro)
			: "página aberta sem HTTPS",
	});
	throw new SemMicrofone(motivo);
}

async function pedirMicrofone() {
	if (
		!navigator.mediaDevices?.getUserMedia ||
		typeof MediaRecorder === "undefined"
	) {
		recusar("sem_suporte", "navegador sem gravação de áudio");
	}
	try {
		return await navigator.mediaDevices.getUserMedia({
			audio: {
				channelCount: 1,
				echoCancellation: true,
				noiseSuppression: true,
				autoGainControl: true,
			},
		});
	} catch (erro) {
		const { name } = erro as Error;
		return recusar(
			name === "NotAllowedError" ? "negado" : "sem_microfone",
			erro,
		);
	}
}

// Se o navegador não deixar medir, a gravação segue sem a faixa se mexer.
function medirVolume(fluxo: MediaStream) {
	const contexto = new AudioContext();
	const analisador = contexto.createAnalyser();
	analisador.fftSize = 1024;
	contexto.createMediaStreamSource(fluxo).connect(analisador);
	const amostras = new Float32Array(analisador.fftSize);
	let maior = 0;
	let medidas = 0;
	const ler = () => {
		analisador.getFloatTimeDomainData(amostras);
		const pico = amostras.reduce((m, valor) => Math.max(m, Math.abs(valor)), 0);
		if (contexto.state === "running") medidas++;
		maior = Math.max(maior, pico);
		return pico;
	};
	const relogio = setInterval(ler, 50);
	return {
		ler,
		silencio: () => medidas > 0 && maior < PICO_DE_VOZ,
		fechar: () => {
			clearInterval(relogio);
			void contexto.close();
		},
	};
}

export async function gravar(): Promise<Gravacao> {
	const fluxo = await pedirMicrofone();
	try {
		return iniciar(fluxo);
	} catch (erro) {
		desligar(fluxo);
		return recusar("sem_suporte", erro);
	}
}

// Apaga também o aviso de microfone em uso no celular.
function desligar(fluxo: MediaStream) {
	for (const faixa of fluxo.getTracks()) faixa.stop();
}

function iniciar(fluxo: MediaStream): Gravacao {
	const inicio = performance.now();
	const volume = medirVolume(fluxo);
	const gravador = new MediaRecorder(fluxo, {
		mimeType: FORMATOS.find((tipo) => MediaRecorder.isTypeSupported(tipo)),
		audioBitsPerSecond: 32_000,
	});
	const partes: Blob[] = [];
	gravador.ondataavailable = ({ data }) => partes.push(data);
	const parar = () => {
		if (gravador.state !== "inactive") gravador.stop();
	};
	const fim = setTimeout(parar, DURACAO_MAXIMA_MS);

	const fala = new Promise<Blob | null>((resolver) => {
		gravador.onstop = () => {
			clearTimeout(fim);
			const curta = performance.now() - inicio < DURACAO_MINIMA_MS;
			const mudo = curta || volume.silencio();
			volume.fechar();
			desligar(fluxo);
			resolver(mudo ? null : new Blob(partes, { type: gravador.mimeType }));
		};
	});
	gravador.start();
	return { inicio, nivel: volume.ler, parar, fala };
}
