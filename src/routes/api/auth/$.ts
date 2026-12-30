import { createFileRoute } from "@tanstack/react-router";
import { atenderAuth } from "../../../server/auth.server";

export const Route = createFileRoute("/api/auth/$")({
	server: {
		handlers: {
			GET: ({ request }) => atenderAuth(request),
			POST: ({ request }) => atenderAuth(request),
		},
	},
});
