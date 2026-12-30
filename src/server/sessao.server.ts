import { appendResponseHeader } from "@tanstack/react-start/server";
import { lerUsuario, obterAuth } from "./auth.server";
import { obterEnv } from "./env.server";
import { anotar } from "./registro.server";

export async function lerUsuarioDaSessao(cabecalhos: Headers) {
	const usuario = await lerUsuario(
		obterAuth(),
		obterEnv().EMAILS_AUTORIZADOS,
		cabecalhos,
		(cookies) => appendResponseHeader("set-cookie", cookies),
	);
	anotar({ usuario: usuario?.id });
	return usuario;
}
