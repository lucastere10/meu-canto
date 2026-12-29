import { createFileRoute } from "@tanstack/react-router";
import { obterAuth } from "../../../server/auth.server";

export const Route = createFileRoute("/api/auth/$")({
	server: {
		handlers: {
			GET: ({ request }) => obterAuth().handler(request),
			POST: ({ request }) => obterAuth().handler(request),
		},
	},
});
