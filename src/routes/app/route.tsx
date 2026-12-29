import { queryOptions } from "@tanstack/react-query";
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { buscarUsuario } from "../../lib/sessao";

// O servidor confere o acesso em cada pedido de dados. Aqui basta conferir de
// tempos em tempos, para trocar de tela sem esperar.
const consultaUsuario = queryOptions({
	queryKey: ["usuario"],
	queryFn: () => buscarUsuario(),
	staleTime: 5 * 60 * 1000,
});

export const Route = createFileRoute("/app")({
	beforeLoad: async ({ context }) => {
		const usuario = await context.queryClient.fetchQuery(consultaUsuario);
		if (!usuario) throw redirect({ to: "/entrar" });
		return { usuario };
	},
	component: Outlet,
});
