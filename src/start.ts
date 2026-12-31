import { createCsrfMiddleware, createStart } from "@tanstack/react-start";
import { registrarFuncao, registrarPedido } from "./lib/observabilidade";
import { fetchObservado } from "./lib/telemetria";

// O framework só aplica a proteção contra CSRF sozinho quando este arquivo não
// existe. Ela precisa continuar na lista.
const protecaoCsrf = createCsrfMiddleware({
	filter: (ctx) => ctx.handlerType === "serverFn",
});

export const startInstance = createStart(() => ({
	requestMiddleware: [registrarPedido, protecaoCsrf],
	functionMiddleware: [registrarFuncao],
	serverFns: { fetch: fetchObservado },
}));
