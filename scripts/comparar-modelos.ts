// Compara modelos e qualidades com fotos reais, usando as mesmas instruções do
// app. Coloque as fotos em fotos-de-teste/ e, se quiser, um .txt com o mesmo
// nome contendo o pedido. Usa a chave do .env e gasta crédito da OpenAI.
import { mkdir, readdir } from "node:fs/promises";
import { basename, extname, join } from "node:path";
import {
	calcularTamanhoDaSaida,
	criarGerador,
	lerConfigDeImagem,
} from "../src/server/openai.server";

const PASTA = "fotos-de-teste";
const PEDIDO_PADRAO =
	"Deixe o ambiente mais aconchegante, com plantas e luz quente.";
const COMBINACOES = [
	["gpt-image-2.6-flare", "medium"],
	["gpt-image-2.6-flare", "high"],
	["gpt-image-2.6-sunburst", "medium"],
	["gpt-image-2.6-sunburst", "high"],
] as const;
// Estimativa folgada por imagem: saída, foto enviada e instruções.
const CUSTO_ESTIMADO = 0.06;

const config = lerConfigDeImagem(process.env);
const nomes = (await readdir(PASTA).catch(() => [])).filter((nome) =>
	/\.(jpe?g|png|webp|heic)$/i.test(nome),
);
if (nomes.length === 0) {
	console.error(`Coloque ao menos uma foto na pasta ${PASTA}/ e rode de novo.`);
	process.exit(1);
}

const total = nomes.length * COMBINACOES.length;
const resposta = prompt(
	`${nomes.length} foto(s) x ${COMBINACOES.length} combinações = ${total} imagens, até uns US$ ${(total * CUSTO_ESTIMADO).toFixed(2)}. Continuar? (s/n)`,
);
if (resposta?.trim().toLowerCase() !== "s") process.exit(0);

const saida = join(PASTA, "resultado");
await mkdir(saida, { recursive: true });
const escapar = Bun.escapeHTML;
const linhas: string[] = [];
let gasto = 0;

for (const nome of nomes) {
	const base = basename(nome, extname(nome));
	const texto = Bun.file(join(PASTA, `${base}.txt`));
	const pedido = (await texto.exists())
		? (await texto.text()).trim()
		: PEDIDO_PADRAO;

	// O mesmo preparo que o celular faz antes de enviar.
	const foto = await new Bun.Image(Bun.file(join(PASTA, nome)))
		.resize(2048, 2048, { fit: "inside", withoutEnlargement: true })
		.jpeg({ quality: 88 })
		.bytes();
	const { width, height } = await new Bun.Image(foto).metadata();
	await Bun.write(join(saida, `${base}-original.jpg`), foto);

	const colunas = await Promise.all(
		COMBINACOES.map(async ([modelo, qualidade]) => {
			const gerar = criarGerador({
				...config,
				MODELO_DE_IMAGEM: modelo,
				QUALIDADE_DE_IMAGEM: qualidade,
			});
			const titulo = `${modelo.replace("gpt-image-", "")}, ${qualidade}`;
			const inicio = performance.now();
			try {
				const { imagens, custoMicrodolares } = await gerar({
					pedido,
					imagens: [foto],
					tamanho: calcularTamanhoDaSaida(width, height),
					opcoes: 1,
				});
				const custo = custoMicrodolares / 1_000_000;
				gasto += custo;
				const segundos = Math.round((performance.now() - inicio) / 1000);
				const arquivo = `${base}-${modelo}-${qualidade}.jpg`;
				await Bun.write(join(saida, arquivo), imagens[0]);
				console.info(
					`ok  ${nome}  ${titulo}  ${segundos}s  US$ ${custo.toFixed(3)}`,
				);
				return `<figure><img src="${encodeURIComponent(arquivo)}"><figcaption>${titulo}<br>${segundos}s, US$ ${custo.toFixed(3)}</figcaption></figure>`;
			} catch (erro) {
				console.error(`FALHOU  ${nome}  ${titulo}  ${erro}`);
				return `<figure><figcaption>${titulo}<br>${escapar(String(erro))}</figcaption></figure>`;
			}
		}),
	);
	linhas.push(
		`<h2>${escapar(pedido)}</h2><section><figure><img src="${encodeURIComponent(`${base}-original.jpg`)}"><figcaption>Original</figcaption></figure>${colunas.join("")}</section>`,
	);
}

await Bun.write(
	join(saida, "index.html"),
	`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Comparação de modelos</title><style>body{font:16px system-ui;margin:24px}section{display:grid;grid-template-columns:repeat(5,minmax(240px,1fr));gap:12px;overflow:auto}figure{margin:0}img{width:100%}</style><h1>Comparação de modelos</h1>${linhas.join("")}</html>`,
);
console.info(`\nGasto: US$ ${gasto.toFixed(3)}. Abra ${saida}/index.html`);
