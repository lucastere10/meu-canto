import { confirmarEnvioFn, iniciarEnvioFn } from "./ambientes";
import { mensagemDe, relatar } from "./telemetria";

const LADO_ORIGINAL = 2048;
const LADO_MINIATURA = 800;

export class FotoIlegivel extends Error {}

export function calcularTamanho(
	largura: number,
	altura: number,
	ladoMaximo: number,
) {
	const escala = Math.min(1, ladoMaximo / Math.max(largura, altura));
	return {
		largura: Math.max(1, Math.round(largura * escala)),
		altura: Math.max(1, Math.round(altura * escala)),
	};
}

// Redesenhar a foto gera um JPEG novo, sem metadados como a localização da casa.
async function gerarJpeg(foto: ImageBitmap, ladoMaximo: number) {
	const { largura, altura } = calcularTamanho(
		foto.width,
		foto.height,
		ladoMaximo,
	);
	const tela = document.createElement("canvas");
	tela.width = largura;
	tela.height = altura;
	const contexto = tela.getContext("2d");
	if (!contexto) throw new FotoIlegivel();
	contexto.fillStyle = "#fff";
	contexto.fillRect(0, 0, largura, altura);
	contexto.imageSmoothingQuality = "high";
	contexto.drawImage(foto, 0, 0, largura, altura);
	const arquivo = await new Promise<Blob | null>((resolver) => {
		tela.toBlob(resolver, "image/jpeg", 0.88);
	});
	if (!arquivo) throw new FotoIlegivel();
	return { arquivo, largura, altura };
}

async function prepararFoto(arquivo: File) {
	const foto = await createImageBitmap(arquivo, {
		imageOrientation: "from-image",
	}).catch(() => {
		throw new FotoIlegivel();
	});
	try {
		return {
			original: await gerarJpeg(foto, LADO_ORIGINAL),
			miniatura: await gerarJpeg(foto, LADO_MINIATURA),
		};
	} finally {
		foto.close();
	}
}

// O fetch não informa o progresso do envio; o XMLHttpRequest, sim.
function enviarArquivo(
	url: string,
	arquivo: Blob,
	aoAvancar: (enviados: number) => void,
) {
	return new Promise<void>((resolver, rejeitar) => {
		const pedido = new XMLHttpRequest();
		pedido.open("PUT", url);
		pedido.setRequestHeader("content-type", "image/jpeg");
		pedido.timeout = 5 * 60 * 1000;
		pedido.upload.onprogress = (evento) => aoAvancar(evento.loaded);
		pedido.onload = () =>
			pedido.status < 300
				? resolver()
				: rejeitar(new Error(`Envio recusado: ${pedido.status}`));
		pedido.onerror = () => rejeitar(new Error("Envio interrompido"));
		pedido.ontimeout = () => rejeitar(new Error("Envio demorou demais"));
		pedido.send(arquivo);
	});
}

export async function enviarFoto(
	ambienteId: string,
	arquivo: File,
	aoAvancar: (fracao: number) => void,
) {
	const inicio = performance.now();
	const andamento = { etapa: "preparar", kb: Math.round(arquivo.size / 1024) };
	try {
		const imagemId = await executarEnvio(
			ambienteId,
			arquivo,
			aoAvancar,
			andamento,
		);
		relatar("envio.concluido", {
			alvo: imagemId,
			kb: andamento.kb,
			ms: Math.round(performance.now() - inicio),
		});
	} catch (erro) {
		relatar("envio.falhou", {
			...andamento,
			ms: Math.round(performance.now() - inicio),
			mensagem: mensagemDe(erro),
		});
		throw erro;
	}
}

async function executarEnvio(
	ambienteId: string,
	arquivo: File,
	aoAvancar: (fracao: number) => void,
	andamento: { etapa: string; kb: number },
) {
	const { original, miniatura } = await prepararFoto(arquivo);
	andamento.etapa = "pedir endereço";
	const envio = await iniciarEnvioFn({
		data: {
			ambienteId,
			largura: original.largura,
			altura: original.altura,
		},
	});
	if (!envio) throw new Error("Ambiente não encontrado");

	const total = original.arquivo.size + miniatura.arquivo.size;
	andamento.kb = Math.round(total / 1024);
	andamento.etapa = "enviar ao bucket";
	await enviarArquivo(envio.urls.miniatura, miniatura.arquivo, (enviados) =>
		aoAvancar(enviados / total),
	);
	await enviarArquivo(envio.urls.original, original.arquivo, (enviados) =>
		aoAvancar((miniatura.arquivo.size + enviados) / total),
	);

	andamento.etapa = "confirmar";
	const confirmada = await confirmarEnvioFn({
		data: { imagemId: envio.imagemId },
	});
	if (!confirmada) throw new Error("Envio não confirmado");
	return envio.imagemId;
}
