import { redirect } from "@tanstack/react-router";
import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { lerUsuarioDaSessao } from "../server/sessao.server";

export const buscarUsuario = createServerFn({ method: "GET" }).handler(() =>
	lerUsuarioDaSessao(new Headers(getRequestHeaders())),
);

// Toda função que lê ou altera dados passa por aqui.
export const exigirUsuario = createMiddleware({ type: "function" }).server(
	async ({ next }) => {
		const usuario = await lerUsuarioDaSessao(new Headers(getRequestHeaders()));
		if (!usuario) throw redirect({ to: "/entrar" });
		return next({ context: { usuarioId: usuario.id } });
	},
);
