import { AsyncLocalStorage } from "node:async_hooks";

// Registro do que acontece no servidor. Em desenvolvimento, uma linha legível
// por evento; em produção, JSON no formato que o Cloud Logging entende e que
// o Grafana (Loki) também lê.
//
// Nunca registre: códigos de acesso, e-mails completos, nomes de ambientes,
// URLs assinadas, o conteúdo de pedidos ou o que a pessoa ditou.

const NIVEIS = ["debug", "info", "aviso", "erro"] as const;
export type Nivel = (typeof NIVEIS)[number];

const SEVERIDADE: Record<Nivel, string> = {
	debug: "DEBUG",
	info: "INFO",
	aviso: "WARNING",
	erro: "ERROR",
};

export type Campos = Record<
	string,
	string | number | boolean | null | undefined
>;

type Pedido = {
	id: string;
	campos: Campos;
	funcoes: Set<string>;
	medidas: Map<string, { vezes: number; ms: number }>;
	erro?: unknown;
};

const pedidoAtual = new AsyncLocalStorage<Pedido>();

// O mesmo erro pode passar por mais de uma linha. A pilha aparece só na primeira.
const jaDetalhados = new WeakSet<object>();

type Opcoes = {
	formato: "texto" | "json";
	nivel: Nivel;
	escrever: (linha: string) => void;
};

export function criarRegistrador({ formato, nivel, escrever }: Opcoes) {
	const minimo = NIVEIS.indexOf(nivel);

	function registrar(
		nivelDoEvento: Nivel,
		evento: string,
		campos: Campos = {},
		erro?: unknown,
	) {
		if (NIVEIS.indexOf(nivelDoEvento) < minimo) return;
		const pedido = pedidoAtual.getStore();
		const todos = { ...campos, pedido: campos.pedido ?? pedido?.id };
		const falha = erro === undefined ? undefined : descreverErro(erro);
		if (falha && erro instanceof Error) {
			if (jaDetalhados.has(erro)) falha.pilha = "";
			jaDetalhados.add(erro);
		}
		escrever(
			formato === "json"
				? emJson(nivelDoEvento, evento, todos, falha)
				: emTexto(nivelDoEvento, evento, todos, falha),
		);
	}

	return {
		debug: (evento: string, campos?: Campos) =>
			registrar("debug", evento, campos),
		info: (evento: string, campos?: Campos) =>
			registrar("info", evento, campos),
		aviso: (evento: string, campos?: Campos, erro?: unknown) =>
			registrar("aviso", evento, campos, erro),
		erro: (evento: string, campos?: Campos, erro?: unknown) =>
			registrar("erro", evento, campos, erro),
	};
}

export type Registrador = ReturnType<typeof criarRegistrador>;

type Falha = { tipo: string; codigo?: string; mensagem: string; pilha: string };

// Mensagens de erro podem repetir dados: o Drizzle inclui os parâmetros da
// consulta, e outras bibliotecas citam e-mails e endereços assinados.
function limpar(texto: string) {
	return texto
		.replace(/\nparams:[\s\S]*?(?=\n\s+at |$)/g, "")
		.replace(/[^\s"'<>=(]+@[^\s"'<>)]+\.[a-z]+/gi, "[e-mail]")
		.replace(/(https?:\/\/[^\s"'?]+)\?[^\s"']*/g, "$1?[...]");
}

export function descreverErro(erro: unknown): Falha {
	if (!(erro instanceof Error)) {
		return { tipo: "Desconhecido", mensagem: limpar(String(erro)), pilha: "" };
	}
	const causa = erro.cause instanceof Error ? erro.cause : undefined;
	const codigo =
		(erro as { code?: unknown }).code ?? (causa as { code?: unknown })?.code;
	const mensagem = [erro.message, causa?.message]
		.filter((parte) => parte !== undefined)
		.map(limpar)
		.join(" | ");
	return {
		tipo: erro.name,
		codigo: codigo === undefined ? undefined : String(codigo),
		mensagem,
		pilha: limpar(erro.stack ?? ""),
	};
}

function emJson(nivel: Nivel, evento: string, campos: Campos, falha?: Falha) {
	return JSON.stringify({
		severity: SEVERIDADE[nivel],
		time: new Date().toISOString(),
		message: falha ? `${evento}: ${falha.mensagem}` : evento,
		evento,
		...campos,
		// Junta as linhas do pedido ao rastro que o Google Cloud já mostra.
		...(process.env.PROJETO_GCP &&
			campos.pedido && {
				"logging.googleapis.com/trace": `projects/${process.env.PROJETO_GCP}/traces/${campos.pedido}`,
			}),
		...(falha && {
			erro_tipo: falha.tipo,
			erro_codigo: falha.codigo,
			stack_trace: falha.pilha,
		}),
	});
}

const COR: Record<Nivel, string> = {
	debug: "\x1b[2m",
	info: "\x1b[36m",
	aviso: "\x1b[33m",
	erro: "\x1b[31m",
};
const NORMAL = "\x1b[0m";

// Quebras de linha e códigos de terminal vindos de fora não podem forjar linhas.
const umaLinha = (texto: string) =>
	// biome-ignore lint/suspicious/noControlCharactersInRegex: é justamente o que se remove
	texto.replace(/[\u0000-\u001f\u007f-\u009f]+/g, " ");

function emTexto(nivel: Nivel, evento: string, campos: Campos, falha?: Falha) {
	const cor = process.env.NO_COLOR ? "" : COR[nivel];
	const fim = cor && NORMAL;
	const hora = new Date().toLocaleTimeString("pt-BR");
	const detalhes = Object.entries(campos)
		.filter(([, valor]) => valor !== undefined && valor !== null)
		.map(([nome, valor]) => {
			const texto = umaLinha(String(valor));
			// No terminal, o começo do identificador basta para comparar linhas.
			const curto = nome === "pedido" || nome === "usuario";
			return `${nome}=${curto ? texto.slice(0, 8) : texto}`;
		})
		.join(" ");
	const linha = `${hora} ${cor}${nivel.toUpperCase().padEnd(5)}${fim} ${umaLinha(evento)} ${detalhes}`;
	if (!falha) return linha.trimEnd();
	const codigo = falha.codigo ? ` [${falha.codigo}]` : "";
	const pilha = falha.pilha
		.split("\n")
		.filter((item) => /^\s*at |@/.test(item) && !item.includes("node_modules"))
		.slice(0, 6)
		.map((item) => `\n         ${item.trim()}`)
		.join("");
	return `${linha.trimEnd()}\n         ${cor}${falha.tipo}${codigo}: ${umaLinha(falha.mensagem)}${fim}${pilha}`;
}

function nivelInicial(): Nivel {
	const pedido = process.env.NIVEL_DE_LOG as Nivel | undefined;
	if (pedido && NIVEIS.includes(pedido)) return pedido;
	return process.env.NODE_ENV === "production" ? "info" : "debug";
}

const emTeste = process.env.NODE_ENV === "test";

// Guardado antes de o console ser interceptado, para um não chamar o outro.
const consoleOriginal = { error: console.error, log: console.log };

export const registrar = criarRegistrador({
	formato: process.env.NODE_ENV === "production" ? "json" : "texto",
	nivel: nivelInicial(),
	escrever: (linha) => {
		if (!emTeste) consoleOriginal.log(linha);
	},
});

// ---------------------------------------------------------------------------
// Acompanhamento de cada pedido

const LENTO_EM_MS = 2000;
// Criar uma imagem levou de 8 a 11 segundos nos testes com fotos reais.
const LENTO_POR_TIPO: Record<string, number> = { openai: 60_000 };

const ehCancelamento = (erro: unknown) =>
	(erro as { name?: unknown } | null)?.name === "AbortError";

// Usa o identificador que o Cloud Run e o Grafana já propagam, quando existe.
function identificar(cabecalhos: Headers) {
	const rastro = cabecalhos
		.get("traceparent")
		?.match(/^[0-9a-f]{2}-([0-9a-f]{32})-/)?.[1];
	return rastro ?? crypto.randomUUID().replaceAll("-", "");
}

const sessaoValida = (valor: string | null) =>
	valor && /^[a-z0-9]{1,16}$/.test(valor) ? valor : undefined;

export async function acompanharPedido<T extends { response: Response }>(
	request: Request,
	seguir: () => T | Promise<T>,
	saida: Registrador = registrar,
): Promise<T> {
	const pedido: Pedido = {
		id: identificar(request.headers),
		campos: { sessao: sessaoValida(request.headers.get("x-sessao")) },
		funcoes: new Set(),
		medidas: new Map(),
	};
	const inicio = performance.now();

	return pedidoAtual.run(pedido, async () => {
		try {
			const resultado = await seguir();
			encerrar(resultado.response.status);
			return resultado;
		} catch (erro) {
			if (ehCancelamento(erro)) encerrar("cancelado");
			else if (erro instanceof Response) encerrar(erro.status);
			else {
				pedido.erro ??= erro;
				encerrar(500);
			}
			throw erro;
		}
	});

	function encerrar(status: number | "cancelado") {
		const { pathname } = new URL(request.url);
		const ms = Math.round(performance.now() - inicio);
		const ehFuncao = pathname.startsWith("/_serverFn/");
		// Esperar a IA é normal. O que interessa é a demora do resto.
		const demora = ms - (pedido.medidas.get("openai")?.ms ?? 0);
		const alvo =
			ehFuncao && pedido.funcoes.size > 0
				? [...pedido.funcoes].join(",")
				: pathname;
		const campos = { status, ms, ...resumirMedidas(pedido), ...pedido.campos };
		const evento = `${request.method} ${alvo}`;

		// O navegador pede este arquivo por conta própria. O ícone é outro.
		if (pathname === "/favicon.ico") saida.debug(evento, campos);
		else if (
			pedido.erro !== undefined ||
			(typeof status === "number" && status >= 500)
		)
			saida.erro(evento, campos, pedido.erro);
		else if (
			(typeof status === "number" && status >= 400) ||
			demora > LENTO_EM_MS
		)
			saida.aviso(evento, campos);
		// Fotos e relatos do celular são muitos e só interessam ao investigar.
		else if (/^\/api\/(fotos|telemetria)/.test(pathname))
			saida.debug(evento, campos);
		else saida.info(evento, campos);
	}
}

function resumirMedidas(pedido: Pedido): Campos {
	return Object.fromEntries(
		[...pedido.medidas].map(([tipo, { vezes, ms }]) => [
			tipo,
			`${vezes}x/${Math.round(ms)}ms`,
		]),
	);
}

// O mesmo que acompanharPedido, para trabalhos que continuam depois da resposta.
export async function acompanharTarefa(
	evento: string,
	campos: Campos,
	executar: () => Promise<void>,
	saida: Registrador = registrar,
) {
	const tarefa: Pedido = {
		id: crypto.randomUUID().replaceAll("-", ""),
		campos: { ...campos },
		funcoes: new Set(),
		medidas: new Map(),
	};
	const inicio = performance.now();
	await pedidoAtual.run(tarefa, async () => {
		await executar().catch((erro) => {
			tarefa.erro ??= erro;
		});
		const resumo = {
			ms: Math.round(performance.now() - inicio),
			...resumirMedidas(tarefa),
			...tarefa.campos,
		};
		if (tarefa.erro !== undefined) saida.erro(evento, resumo, tarefa.erro);
		else saida.info(evento, resumo);
	});
}

// Acrescenta um dado à linha final do pedido em andamento.
export function anotar(campos: Campos) {
	const pedido = pedidoAtual.getStore();
	if (pedido) Object.assign(pedido.campos, campos);
}

export function anotarFuncao(nome: string) {
	pedidoAtual.getStore()?.funcoes.add(nome);
}

// Guarda o erro para a linha final. Devolve false fora de um pedido.
export function anotarErro(erro: unknown) {
	const pedido = pedidoAtual.getStore();
	if (!pedido) return false;
	pedido.erro ??= erro;
	return true;
}

// O erro de verdade fica nos registros. O navegador recebe só o número para
// encontrá-lo, sem consultas do banco nem detalhes do servidor.
export function erroParaFora() {
	const id = pedidoAtual.getStore()?.id.slice(0, 8);
	return new Error(
		id ? `Falha no servidor, pedido ${id}` : "Falha no servidor",
	);
}

function somarMedida(pedido: Pedido | undefined, tipo: string, ms: number) {
	if (!pedido) return;
	const medida = pedido.medidas.get(tipo) ?? { vezes: 0, ms: 0 };
	pedido.medidas.set(tipo, { vezes: medida.vezes + 1, ms: medida.ms + ms });
}

// Mede uma chamada a um serviço de fora e registra se falhar ou demorar.
export async function medir<T>(
	tipo: string,
	operacao: string,
	executar: () => Promise<T>,
	saida: Registrador = registrar,
): Promise<T> {
	const inicio = performance.now();
	const terminar = () => {
		const ms = performance.now() - inicio;
		somarMedida(pedidoAtual.getStore(), tipo, ms);
		return Math.round(ms);
	};
	try {
		const resultado = await executar();
		const ms = terminar();
		if (ms > (LENTO_POR_TIPO[tipo] ?? LENTO_EM_MS))
			saida.aviso(`${tipo}.lento`, { operacao, ms });
		return resultado;
	} catch (erro) {
		saida.erro(`${tipo}.falhou`, { operacao, ms: terminar() }, erro);
		throw erro;
	}
}

// Para medições que chegam por eventos, fora do fluxo de uma função.
export function iniciarMedida(tipo: string) {
	const pedido = pedidoAtual.getStore();
	return (ms: number) => {
		somarMedida(pedido, tipo, ms);
		return pedido?.id;
	};
}

export function mascararEmail(email: unknown) {
	const [nome, dominio] = String(email).split("@");
	return dominio ? `${nome.slice(0, 1)}***@${dominio}` : "inválido";
}

// ---------------------------------------------------------------------------
// Erros que as bibliotecas escrevem direto no console

const INTERCEPTADO = Symbol.for("meu-canto.console");

function interceptarConsole() {
	const marcado = console as unknown as Record<symbol, boolean>;
	if (marcado[INTERCEPTADO]) return;
	marcado[INTERCEPTADO] = true;

	console.error = (...partes: unknown[]) => {
		const erro = partes.find(
			(parte) => parte instanceof Error || ehCancelamento(parte),
		);
		if (ehCancelamento(erro)) {
			registrar.debug("navegador cancelou o carregamento");
			return;
		}
		if (erro) {
			if (!anotarErro(erro)) registrar.erro("erro fora de um pedido", {}, erro);
			return;
		}
		if (process.env.NODE_ENV === "production") {
			registrar.erro(limpar(partes.map(String).join(" ")));
		} else consoleOriginal.error(...partes);
	};
}

if (!emTeste) interceptarConsole();
