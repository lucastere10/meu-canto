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
				autoGainControl: true,
				// Estes filtros deformam a voz: com eles, "luz" virou "blusa" em
				// quase todos os testes. A transcrição lida melhor com o som puro.
				echoCancellation: false,
				noiseSuppression: false,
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

type AoGravar = (bloco: Int16Array) => void;

// Abre o som do microfone na frequência da transcrição ao vivo. Se o navegador
// não aceitar, a gravação segue sem o texto aparecer durante a fala.
async function abrirSom(fluxo: MediaStream, aoGravar: AoGravar) {
	let contexto = new AudioContext({ sampleRate: 24_000 });
	try {
		const fonte = contexto.createMediaStreamSource(fluxo);
		await contexto.audioWorklet.addModule("/gravador-pcm.js");
		const gravador = new AudioWorkletNode(contexto, "gravador-pcm");
		gravador.port.onmessage = ({ data }) => aoGravar(data);
		// Só os nós ligados à saída são processados. Este não emite som.
		fonte.connect(gravador).connect(contexto.destination);
		return { contexto, fonte };
	} catch (erro) {
		relatar("ditado.falhou", {
			etapa: "som_ao_vivo",
			mensagem: mensagemDe(erro),
		});
		void contexto.close();
		contexto = new AudioContext();
		return { contexto, fonte: contexto.createMediaStreamSource(fluxo) };
	}
}

function medirVolume(contexto: AudioContext, fonte: AudioNode) {
	const analisador = contexto.createAnalyser();
	analisador.fftSize = 1024;
	fonte.connect(analisador);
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

// Apaga também o aviso de microfone em uso no celular.
function desligar(fluxo: MediaStream) {
	for (const faixa of fluxo.getTracks()) faixa.stop();
}

export async function gravar(aoGravar: AoGravar): Promise<Gravacao> {
	const fluxo = await pedirMicrofone();
	try {
		return await iniciar(fluxo, aoGravar);
	} catch (erro) {
		desligar(fluxo);
		return recusar("sem_suporte", erro);
	}
}

async function iniciar(
	fluxo: MediaStream,
	aoGravar: AoGravar,
): Promise<Gravacao> {
	const guardados: Int16Array[] = [];
	const { contexto, fonte } = await abrirSom(fluxo, (bloco) => {
		guardados.push(bloco);
		// Enquanto ninguém fala, nada sai do celular nem é cobrado.
		if (volume.silencio()) return;
		for (const guardado of guardados.splice(0)) aoGravar(guardado);
	});
	const volume = medirVolume(contexto, fonte);
	const inicio = performance.now();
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
