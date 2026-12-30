import { createFileRoute } from "@tanstack/react-router";
import { createCsrfMiddleware } from "@tanstack/react-start";
import { receberRelatos } from "../../server/telemetria.server";

export const Route = createFileRoute("/api/telemetria")({
	server: {
		// Só aceita relatos enviados pelas páginas do próprio app.
		middleware: [createCsrfMiddleware()],
		handlers: {
			POST: async ({ request }) =>
				new Response(null, { status: await receberRelatos(request) }),
		},
	},
});
