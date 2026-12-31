import { useSyncExternalStore } from "react";

// Evento do Chrome, ainda fora do padrão, que abre o convite de instalação.
type ConviteDeInstalacao = Event & { prompt: () => Promise<unknown> };

type Situacao = {
	convite: ConviteDeInstalacao | null;
	// "app": já aberto pela tela inicial. "instalado": acabou de ser instalado.
	lugar: "navegador" | "instalado" | "app";
};

const INICIAL: Situacao = { convite: null, lugar: "navegador" };

let situacao = INICIAL;
const ouvintes = new Set<() => void>();

function mudar(nova: Partial<Situacao>) {
	situacao = { ...situacao, ...nova };
	for (const avisar of ouvintes) avisar();
}

export function iniciarInstalacao() {
	if (typeof window === "undefined") return;
	if (window.matchMedia("(display-mode: standalone)").matches) {
		mudar({ lugar: "app" });
	}
	window.addEventListener("beforeinstallprompt", (evento) => {
		// Sem isto, o Chrome mostraria o próprio aviso em qualquer tela.
		evento.preventDefault();
		mudar({ convite: evento as ConviteDeInstalacao });
	});
	window.addEventListener("appinstalled", () =>
		mudar({ convite: null, lugar: "instalado" }),
	);
	// Em desenvolvimento, ele atrapalharia a troca de arquivos ao vivo.
	if (import.meta.env.PROD && "serviceWorker" in navigator) {
		void navigator.serviceWorker.register("/sw.js");
	}
}

function assinar(avisar: () => void) {
	ouvintes.add(avisar);
	return () => ouvintes.delete(avisar);
}

// Sem o convite do Chrome, resta explicar o caminho no menu de cada navegador.
function explicar() {
	const { userAgent, maxTouchPoints } = navigator;
	// O iPad se apresenta como um Mac, mas só ele tem tela de toque.
	const ehApple =
		/iPhone|iPad/.test(userAgent) ||
		(/Macintosh/.test(userAgent) && maxTouchPoints > 1);
	if (ehApple) {
		return "No Safari, toque em Compartilhar e depois em “Adicionar à Tela de Início”.";
	}
	if (/Android/.test(userAgent)) {
		return "Abra o menu do navegador e toque em “Adicionar à tela inicial”.";
	}
	return "Abra o menu do Chrome ou do Edge e procure a opção de instalar.";
}

export function useInstalar() {
	const { convite, lugar } = useSyncExternalStore(
		assinar,
		() => situacao,
		() => INICIAL,
	);
	return {
		lugar,
		// Devolve a explicação quando o navegador não abre o convite sozinho.
		async instalar() {
			if (!convite) return explicar();
			await convite.prompt();
			// O Chrome só deixa usar cada convite uma vez.
			mudar({ convite: null });
			return "";
		},
	};
}
