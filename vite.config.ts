import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import certificadoLocal from "@vitejs/plugin-basic-ssl";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// O navegador só libera o microfone e o compartilhamento em https. Com
// "bun run dev:https", o app abre assim na rede de casa, com um certificado
// feito aqui mesmo, e o endereço do .env vale com https.
const emHttps = process.env.HTTPS_LOCAL === "1";

// O Bun só lê o .env quando o processo nasce. O Vite reinicia o servidor quando
// o arquivo muda, mas sem reler os valores, e o app seguiria com os antigos.
function relerEnv() {
	if (!existsSync(".env")) return;
	const valores = parseEnv(readFileSync(".env", "utf8"));
	Object.assign(process.env, valores);
	if (emHttps && process.env.BETTER_AUTH_URL) {
		process.env.BETTER_AUTH_URL = process.env.BETTER_AUTH_URL.replace(
			/^http:/,
			"https:",
		);
	}
	console.info(`.env lido: ${Object.keys(valores).length} variáveis em uso`);
}

export default defineConfig(({ command }) => {
	if (command === "serve") relerEnv();
	return {
		// Em produção, o servidor leva junto as bibliotecas que usa. O contêiner fica
		// sem node_modules: menor e mais rápido para acordar.
		ssr: command === "build" ? { noExternal: true } : undefined,
		plugins: [
			tailwindcss(),
			tanstackStart({
				serverFns: {
					// Nome legível no endereço, para os registros e o navegador.
					generateFunctionId: ({ functionName }) =>
						functionName.replace(/_createServerFn_handler$/, ""),
				},
			}),
			viteReact(),
			emHttps && certificadoLocal({ name: "meu-canto", ttlDays: 365 }),
		],
	};
});
