import { isNotFound, isRedirect } from "@tanstack/react-router";
import { createMiddleware } from "@tanstack/react-start";
import {
	acompanharPedido,
	anotar,
	anotarErro,
	anotarFuncao,
	erroParaFora,
} from "../server/registro.server";

// Uma linha para cada pedido que chega ao servidor.
export const registrarPedido = createMiddleware().server(({ next, request }) =>
	acompanharPedido(request, next),
);

// Dá nome às funções chamadas e guarda o erro que as interrompeu.
export const registrarFuncao = createMiddleware({ type: "function" }).server(
	async ({ next, serverFnMeta }) => {
		anotarFuncao(serverFnMeta.name);
		try {
			return await next();
		} catch (erro) {
			if (isRedirect(erro)) anotar({ resultado: "sem acesso" });
			else if (isNotFound(erro)) anotar({ resultado: "não encontrado" });
			else {
				anotarErro(erro);
				throw erroParaFora();
			}
			throw erro;
		}
	},
);
