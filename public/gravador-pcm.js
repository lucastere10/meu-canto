// Roda na parte de áudio do navegador. Entrega o som do microfone em blocos de
// 100 ms, no formato que a transcrição ao vivo pede: PCM de 16 bits a 24 kHz.
class GravadorPcm extends AudioWorkletProcessor {
	bloco = new Int16Array(2400);
	usados = 0;

	process([[canal]]) {
		for (const amostra of canal ?? []) {
			this.bloco[this.usados++] = Math.max(-1, Math.min(1, amostra)) * 32767;
			if (this.usados === this.bloco.length) {
				this.port.postMessage(this.bloco);
				this.usados = 0;
			}
		}
		return true;
	}
}

registerProcessor("gravador-pcm", GravadorPcm);
