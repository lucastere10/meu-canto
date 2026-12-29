// Confere o bucket do .env: envia, lê e apaga um arquivo de teste,
// e verifica se o navegador pode enviar e se o bucket é privado.
import {
	criarArmazenamento,
	lerConfigArmazenamento,
} from "../src/server/armazenamento.server";

const armazenamento = criarArmazenamento(lerConfigArmazenamento(process.env));
const origem = process.env.BETTER_AUTH_URL || "http://localhost:3000";
const dono = "teste-de-configuracao";
const imagemId = crypto.randomUUID();
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
const url = armazenamento.urlDeEnvio(dono, imagemId, "original");

let falhas = 0;
async function conferir(nome: string, teste: () => Promise<boolean>) {
	const erro = await teste().then(
		(ok) => (ok ? "" : "resultado inesperado"),
		(motivo) => String(motivo),
	);
	if (erro) falhas++;
	console.info(`${erro ? "FALHOU" : "ok"}  ${nome}${erro ? `: ${erro}` : ""}`);
}

await conferir("navegador pode enviar (CORS)", async () => {
	const resposta = await fetch(url, {
		method: "OPTIONS",
		headers: {
			origin: origem,
			"access-control-request-method": "PUT",
			"access-control-request-headers": "content-type",
		},
	});
	const liberada = resposta.headers.get("access-control-allow-origin");
	return resposta.ok && (liberada === "*" || liberada === origem);
});
await conferir("envio por URL assinada", async () => {
	const resposta = await fetch(url, {
		method: "PUT",
		body: jpeg,
		headers: { "content-type": "image/jpeg" },
	});
	if (!resposta.ok) throw new Error(`status ${resposta.status}`);
	return true;
});
await conferir("leitura pelo servidor", () =>
	armazenamento.ehJpegValido(dono, imagemId, "original"),
);
await conferir("bucket fechado para quem não tem assinatura", async () => {
	const resposta = await fetch(url.split("?")[0]);
	return !resposta.ok;
});
await conferir("exclusão", async () => {
	await armazenamento.apagar(dono, [imagemId]);
	return (await armazenamento.abrir(dono, imagemId, "original")) === null;
});

process.exit(falhas ? 1 : 0);
