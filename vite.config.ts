import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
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
});
