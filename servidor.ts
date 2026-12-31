// Servidor de produção: entrega os arquivos do navegador e passa o resto para o
// app. Em desenvolvimento, quem faz isso é o Vite.

const PASTA = "./dist/client";
// O TypeScript não precisa conhecer este arquivo, que só existe depois do build.
const CAMINHO_DO_APP = "./dist/server/server.js";

type App = { fetch: (pedido: Request) => Response | Promise<Response> };
const { default: app } = (await import(CAMINHO_DO_APP)) as { default: App };

const SEGURANCA = {
	"strict-transport-security": "max-age=31536000",
	"x-content-type-options": "nosniff",
	"x-frame-options": "DENY",
	"referrer-policy": "strict-origin-when-cross-origin",
};

type Formato = "br" | "gzip" | "original";
type Arquivo = {
	versoes: Partial<Record<Formato, ReturnType<typeof Bun.file>>>;
	cabecalhos: Record<string, string>;
};

function validadeDe(caminho: string) {
	// O nome destes muda a cada versão, então nunca ficam velhos.
	if (caminho.startsWith("/assets/"))
		return "public, max-age=31536000, immutable";
	if (/^\/(fontes|icones|exemplo)\//.test(caminho))
		return "public, max-age=604800";
	return "no-cache";
}

// A lista é fechada na partida: nada fora dela é lido do disco.
async function listarArquivos() {
	const arquivos = new Map<string, Arquivo>();
	const nomes = [...new Bun.Glob("**/*").scanSync(PASTA)].map((nome) =>
		nome.replaceAll("\\", "/"),
	);
	for (const nome of nomes) {
		if (/\.(br|gz)$/.test(nome)) continue;
		const original = Bun.file(`${PASTA}/${nome}`);
		arquivos.set(`/${nome}`, {
			versoes: {
				original,
				br: nomes.includes(`${nome}.br`)
					? Bun.file(`${PASTA}/${nome}.br`)
					: undefined,
				gzip: nomes.includes(`${nome}.gz`)
					? Bun.file(`${PASTA}/${nome}.gz`)
					: undefined,
			},
			cabecalhos: {
				"content-type": nome.endsWith(".webmanifest")
					? "application/manifest+json"
					: original.type,
				"cache-control": validadeDe(`/${nome}`),
				etag: `"${Bun.hash(await original.bytes()).toString(36)}"`,
				vary: "accept-encoding",
			},
		});
	}
	return arquivos;
}

function entregar(arquivo: Arquivo, pedido: Request) {
	const { versoes, cabecalhos } = arquivo;
	if (pedido.headers.get("if-none-match")?.includes(cabecalhos.etag)) {
		return new Response(null, { status: 304, headers: cabecalhos });
	}
	const aceitos = pedido.headers.get("accept-encoding") ?? "";
	const formato = (["br", "gzip"] as const).find(
		(nome) => versoes[nome] && aceitos.includes(nome),
	);
	return new Response(versoes[formato ?? "original"], {
		headers: {
			...cabecalhos,
			...(formato && { "content-encoding": formato }),
		},
	});
}

// O Google recebe em https e repassa em http, com o endereço de quem acessou no
// fim da lista. O que vem antes na lista pode ter sido inventado.
function comoChegou(pedido: Request) {
	const url = new URL(pedido.url);
	const cabecalhos = new Headers(pedido.headers);
	if (cabecalhos.get("x-forwarded-proto") === "https") url.protocol = "https:";
	const quem = cabecalhos.get("x-forwarded-for")?.split(",").at(-1)?.trim();
	if (quem) cabecalhos.set("x-forwarded-for", quem);
	return new Request(url, new Request(pedido, { headers: cabecalhos }));
}

const arquivos = await listarArquivos();

// Um ensaio antes de abrir a porta. Se faltar configuração, esta versão não
// recebe ninguém, e o Cloud Run mantém a anterior no ar.
const ensaio = await app.fetch(new Request("http://localhost/"));
const pagina = await ensaio.text();
if (ensaio.status >= 500) {
	console.error("A página inicial não abriu. O motivo está na linha acima.");
	process.exit(1);
}
const perdidos = (pagina.match(/\/assets\/[\w.-]+/g) ?? []).filter(
	(nome) => !arquivos.has(nome),
);
if (perdidos.length) {
	console.error(`A página inicial pede arquivos que não existem: ${perdidos}`);
	process.exit(1);
}

const servidor = Bun.serve({
	port: Number(process.env.PORT ?? 8080),
	// Uma imagem pode levar minutos. Quem corta pedidos longos é o Cloud Run.
	idleTimeout: 0,
	// O maior envio que passa por aqui é um ditado, de até 4 MB.
	maxRequestBodySize: 8 * 1024 * 1024,
	async fetch(pedido) {
		const arquivo = /^(GET|HEAD)$/.test(pedido.method)
			? arquivos.get(new URL(pedido.url).pathname)
			: undefined;
		const resposta = arquivo
			? entregar(arquivo, pedido)
			: await app.fetch(comoChegou(pedido));
		for (const [nome, valor] of Object.entries(SEGURANCA)) {
			resposta.headers.set(nome, valor);
		}
		return resposta;
	},
});
console.info(`Meu Canto na porta ${servidor.port}`);

// O Cloud Run avisa antes de desligar. Quem já está sendo atendido termina.
process.on("SIGTERM", async () => {
	await servidor.stop();
	process.exit(0);
});

export {};
