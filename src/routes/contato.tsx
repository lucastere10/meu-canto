import { createFileRoute, redirect } from "@tanstack/react-router";

// Endereço curto para divulgar. O formulário fica na página inicial.
export const Route = createFileRoute("/contato")({
	beforeLoad: () => {
		throw redirect({ to: "/", hash: "contato" });
	},
});
