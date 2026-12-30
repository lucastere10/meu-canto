// Deixa prontas as versões compactadas dos arquivos do navegador. Feito uma vez,
// na construção, para o servidor não gastar tempo com isso.
import { brotliCompressSync, constants, gzipSync } from "node:zlib";

const PASTA = "dist/client";
const COMPACTAVEIS = /\.(js|css|svg|html|txt|webmanifest)$/;
const TAMANHO_MINIMO = 1024;

let antes = 0;
let depois = 0;
for (const nome of new Bun.Glob("**/*").scanSync(PASTA)) {
	if (!COMPACTAVEIS.test(nome)) continue;
	const conteudo = await Bun.file(`${PASTA}/${nome}`).bytes();
	if (conteudo.length < TAMANHO_MINIMO) continue;
	const brotli = brotliCompressSync(conteudo, {
		params: { [constants.BROTLI_PARAM_QUALITY]: 11 },
	});
	await Bun.write(`${PASTA}/${nome}.br`, brotli);
	await Bun.write(`${PASTA}/${nome}.gz`, gzipSync(conteudo, { level: 9 }));
	antes += conteudo.length;
	depois += brotli.length;
}
const emKb = (bytes: number) => Math.round(bytes / 1024);
console.info(`Compactados: de ${emKb(antes)} KB para ${emKb(depois)} KB`);
