import { useSyncExternalStore } from "react";

// Evento do Chrome, ainda fora do padrão, que abre o convite de instalação.
type ConviteDeInstalacao = Event & { prompt: () => Promise<unknown> };

let convite: ConviteDeInstalacao | null = null;
const ouvintes = new Set<() => void>();

function mudar(novo: ConviteDeInstalacao | null) {
	convite = novo;
	for (const avisar of ouvintes) avisar();
}

export function iniciarInstalacao() {
	if (typeof window === "undefined") return;
	window.addEventListener("beforeinstallprompt", (evento) => {
		// Sem isto, o Chrome mostraria o próprio aviso em qualquer tela.
		evento.preventDefault();
		mudar(evento as ConviteDeInstalacao);
	});
	window.addEventListener("appinstalled", () => mudar(null));
	// Em desenvolvimento, ele atrapalharia a troca de arquivos ao vivo.
	if (import.meta.env.PROD && "serviceWorker" in navigator) {
		void navigator.serviceWorker.register("/sw.js");
	}
}

function assinar(avisar: () => void) {
	ouvintes.add(avisar);
	return () => ouvintes.delete(avisar);
}

// Devolve null quando não dá para instalar ou o app já está instalado.
export function useInstalar() {
	const atual = useSyncExternalStore(
		assinar,
		() => convite,
		() => null,
	);
	if (!atual) return null;
	return async () => {
		await atual.prompt();
		// O Chrome só deixa usar cada convite uma vez.
		mudar(null);
	};
}
