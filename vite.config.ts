import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// O Bun só lê o .env quando o processo nasce. O Vite reinicia o servidor quando
// o arquivo muda, mas sem reler os valores, e o app seguiria com os antigos.
function relerEnv() {
	if (!existsSync(".env")) return;
	const valores = parseEnv(readFileSync(".env", "utf8"));
	Object.assign(process.env, valores);
	console.info(`.env lido: ${Object.keys(valores).length} variáveis em uso`);
}

export default defineConfig(({ command }) => {
	if (command === "serve") relerEnv();
	return {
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
		],
	};
});
