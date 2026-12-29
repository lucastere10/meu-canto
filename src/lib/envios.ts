import type { QueryClient } from "@tanstack/react-query";
import { isRedirect } from "@tanstack/react-router";
import { useSyncExternalStore } from "react";
import { enviarFoto, FotoIlegivel } from "./envio-de-foto";

// A fila vive fora das telas: o envio continua se a pessoa mudar de página.

export type Envio = {
	id: string;
	ambienteId: string;
	arquivo: File;
	previa: string;
	estado: "esperando" | "enviando" | "erro";
	fracao: number;
	erro?: { texto: string; podeRepetir: boolean };
};

function explicarErro(motivo: unknown): Envio["erro"] {
	if (motivo instanceof FotoIlegivel) {
		return {
			texto: "Este arquivo não abriu como foto. Escolha outro.",
			podeRepetir: false,
		};
	}
	return {
		texto: isRedirect(motivo)
			? "Seu acesso venceu. Entre de novo para enviar a foto."
			: "A foto não foi enviada. Confira a internet e tente de novo.",
		podeRepetir: true,
	};
}

type Situacao = {
	envios: Envio[];
	guardadas: { ambienteId: string; quantidade: number } | null;
};

const VAZIA: Situacao = { envios: [], guardadas: null };
let situacao = VAZIA;
let trabalhando = false;
let proximoId = 1;
const ouvintes = new Set<() => void>();

function mudar(nova: Partial<Situacao>) {
	situacao = { ...situacao, ...nova };
	for (const avisar of ouvintes) avisar();
}

function mudarEnvio(id: string, mudanca: Partial<Envio>) {
	mudar({
		envios: situacao.envios.map((envio) =>
			envio.id === id ? { ...envio, ...mudanca } : envio,
		),
	});
}

function avisarAntesDeSair(evento: BeforeUnloadEvent) {
	evento.preventDefault();
}

export function useEnvios() {
	return useSyncExternalStore(
		(avisar) => {
			ouvintes.add(avisar);
			return () => ouvintes.delete(avisar);
		},
		() => situacao,
		() => VAZIA,
	);
}

export function adicionarFotos(
	queryClient: QueryClient,
	ambienteId: string,
	arquivos: File[],
) {
	if (arquivos.length === 0) return;
	mudar({
		guardadas: null,
		envios: [
			...situacao.envios,
			...arquivos.map((arquivo) => ({
				// crypto.randomUUID não existe em http://, usado nos testes em casa.
				id: String(proximoId++),
				ambienteId,
				arquivo,
				previa: URL.createObjectURL(arquivo),
				estado: "esperando" as const,
				fracao: 0,
			})),
		],
	});
	void trabalhar(queryClient);
}

export function tentarDeNovo(queryClient: QueryClient, id: string) {
	mudarEnvio(id, { estado: "esperando", fracao: 0, erro: undefined });
	void trabalhar(queryClient);
}

export function descartarEnvio(id: string) {
	const envio = situacao.envios.find((item) => item.id === id);
	if (envio) URL.revokeObjectURL(envio.previa);
	mudar({ envios: situacao.envios.filter((item) => item.id !== id) });
}

export function limparAviso() {
	if (situacao.guardadas) mudar({ guardadas: null });
}

async function trabalhar(queryClient: QueryClient) {
	if (trabalhando) return;
	trabalhando = true;
	window.addEventListener("beforeunload", avisarAntesDeSair);
	try {
		for (;;) {
			const envio = situacao.envios.find((item) => item.estado === "esperando");
			if (!envio) break;
			await enviar(queryClient, envio);
		}
	} finally {
		trabalhando = false;
		window.removeEventListener("beforeunload", avisarAntesDeSair);
	}
}

async function enviar(queryClient: QueryClient, envio: Envio) {
	mudarEnvio(envio.id, { estado: "enviando" });
	try {
		await enviarFoto(envio.ambienteId, envio.arquivo, (fracao) =>
			mudarEnvio(envio.id, { fracao }),
		);
	} catch (motivo) {
		console.error(motivo);
		mudarEnvio(envio.id, { estado: "erro", erro: explicarErro(motivo) });
		return;
	}
	// A foto guardada aparece na lista antes de a prévia sair da tela.
	await queryClient
		.invalidateQueries({ queryKey: ["ambientes"] })
		.catch(() => {});
	const anteriores =
		situacao.guardadas?.ambienteId === envio.ambienteId
			? situacao.guardadas.quantidade
			: 0;
	descartarEnvio(envio.id);
	mudar({
		guardadas: { ambienteId: envio.ambienteId, quantidade: anteriores + 1 },
	});
}
