// Conta ao servidor o que ele não teria como saber: chamadas que nem saíram do
// celular, envios direto ao bucket e telas que quebraram.
//
// Só vão nomes de eventos, tempos e mensagens técnicas. Nunca o que a pessoa
// escreveu, o e-mail ou a foto.

const GUARDADOS = "meu-canto:relatos";
const LIMITE_GUARDADO = 30;
const ESPERA_PARA_REPETIR = 30_000;

export const EVENTOS = [
	"chamada.nao_saiu",
	"envio.concluido",
	"envio.falhou",
	"ditado.concluido",
	"ditado.falhou",
	"imagem.nao_carregou",
	"tela.quebrou",
	"erro.inesperado",
] as const;

export type Relato = {
	evento: (typeof EVENTOS)[number];
	quando: string;
	pagina: string;
	online: boolean;
	alvo?: string;
	etapa?: string;
	mensagem?: string;
	ms?: number;
	kb?: number;
};

// Liga os relatos do celular às linhas do servidor na mesma visita.
const sessao = Math.random().toString(36).slice(2, 10);

let pendentes: Relato[] = [];
let enviando = false;
let espera: ReturnType<typeof setTimeout> | undefined;

function guardar() {
	try {
		if (pendentes.length > 0)
			localStorage.setItem(GUARDADOS, JSON.stringify(pendentes));
		else localStorage.removeItem(GUARDADOS);
	} catch {
		// Sem espaço ou em aba anônima: os relatos ficam só na memória.
	}
}

function recuperar(): Relato[] {
	try {
		const lidos = JSON.parse(localStorage.getItem(GUARDADOS) ?? "[]");
		return Array.isArray(lidos) ? lidos : [];
	} catch {
		return [];
	}
}

async function enviarPendentes() {
	if (enviando || pendentes.length === 0) return;
	enviando = true;
	clearTimeout(espera);
	const lote = pendentes.slice(0, LIMITE_GUARDADO);
	try {
		const resposta = await fetch("/api/telemetria", {
			method: "POST",
			headers: { "content-type": "application/json", "x-sessao": sessao },
			body: JSON.stringify(lote),
			keepalive: true,
		});
		// Um lote recusado pelo servidor não melhora se for repetido.
		const repetir = resposta.status >= 500 || resposta.status === 429;
		if (!repetir) pendentes = pendentes.slice(lote.length);
	} catch {
		// Sem conexão: tenta de novo mais tarde ou quando a internet voltar.
	}
	enviando = false;
	guardar();
	if (pendentes.length > 0)
		espera = setTimeout(enviarPendentes, ESPERA_PARA_REPETIR);
}

export function relatar(
	evento: Relato["evento"],
	detalhes: Omit<Relato, "evento" | "quando" | "pagina" | "online"> = {},
) {
	if (typeof window === "undefined") return;
	pendentes = [
		...pendentes,
		{
			evento,
			quando: new Date().toISOString(),
			pagina: location.pathname,
			online: navigator.onLine,
			...detalhes,
			mensagem: detalhes.mensagem?.slice(0, 300),
		},
	].slice(-LIMITE_GUARDADO);
	guardar();
	void enviarPendentes();
}

export const mensagemDe = (erro: unknown) =>
	erro instanceof Error ? `${erro.name}: ${erro.message}` : String(erro);

// O endereço traz o nome da função: legível em produção e, em desenvolvimento,
// dentro de um JSON em base64.
export function nomeDaChamada(caminho: string) {
	const id = caminho.match(/\/_serverFn\/([^/?]+)/)?.[1];
	if (!id) return caminho;
	try {
		const { export: nome } = JSON.parse(
			atob(id.replaceAll("-", "+").replaceAll("_", "/")),
		);
		return String(nome).replace(/_createServerFn_handler$/, "");
	} catch {
		return id;
	}
}

export async function fetchObservado(
	entrada: RequestInfo | URL,
	opcoes?: RequestInit,
) {
	const cabecalhos = new Headers(
		opcoes?.headers ?? (entrada instanceof Request ? entrada.headers : {}),
	);
	cabecalhos.set("x-sessao", sessao);
	const inicio = performance.now();
	try {
		return await fetch(entrada, { ...opcoes, headers: cabecalhos });
	} catch (erro) {
		// Trocar de tela cancela chamadas de propósito. Isso não é falha.
		if ((erro as Error).name !== "AbortError") {
			const url = entrada instanceof Request ? entrada.url : String(entrada);
			relatar("chamada.nao_saiu", {
				alvo: nomeDaChamada(new URL(url, location.origin).pathname),
				ms: Math.round(performance.now() - inicio),
				mensagem: mensagemDe(erro),
			});
		}
		throw erro;
	}
}

let iniciada = false;

export function iniciarTelemetria() {
	if (iniciada || typeof window === "undefined") return;
	iniciada = true;
	pendentes = recuperar();
	void enviarPendentes();

	window.addEventListener("online", () => void enviarPendentes());
	window.addEventListener("unhandledrejection", ({ reason }) => {
		if ((reason as Error | undefined)?.name === "AbortError") return;
		relatar("erro.inesperado", { mensagem: mensagemDe(reason) });
	});
	// Falha ao carregar imagem não sobe pela página: só a fase de captura a vê.
	window.addEventListener(
		"error",
		(evento) => {
			const alvo = evento.target;
			if (alvo instanceof HTMLImageElement) {
				if (alvo.src.startsWith(location.origin)) {
					relatar("imagem.nao_carregou", { alvo: new URL(alvo.src).pathname });
				}
			} else if (evento.message) {
				relatar("erro.inesperado", { mensagem: evento.message });
			}
		},
		true,
	);
}
