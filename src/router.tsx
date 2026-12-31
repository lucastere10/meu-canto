import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query";
import { Abrindo, Erro, NaoEncontrada } from "./components/avisos";
import { iniciarInstalacao } from "./lib/instalacao";
import { iniciarTelemetria, mensagemDe, relatar } from "./lib/telemetria";
import { routeTree } from "./routeTree.gen";

export function getRouter() {
	iniciarTelemetria();
	iniciarInstalacao();
	const queryClient = new QueryClient({
		defaultOptions: { queries: { staleTime: 60_000 } },
	});
	const router = createRouter({
		routeTree,
		context: { queryClient },
		scrollRestoration: true,
		defaultPreload: "intent",
		defaultPreloadStaleTime: 0,
		defaultPendingComponent: Abrindo,
		defaultErrorComponent: Erro,
		defaultOnCatch: (erro) =>
			relatar("tela.quebrou", { mensagem: mensagemDe(erro) }),
		defaultNotFoundComponent: NaoEncontrada,
	});
	setupRouterSsrQueryIntegration({ router, queryClient });
	return router;
}

declare module "@tanstack/react-router" {
	interface Register {
		router: ReturnType<typeof getRouter>;
	}
}
