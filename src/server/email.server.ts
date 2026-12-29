import { Resend } from "resend";
import type { Env } from "./env.server";

export async function enviarCodigo(
	env: Pick<Env, "NODE_ENV" | "RESEND_API_KEY" | "EMAIL_REMETENTE">,
	email: string,
	codigo: string,
	validadeEmMinutos: number,
): Promise<void> {
	if (!env.RESEND_API_KEY || !env.EMAIL_REMETENTE) {
		if (env.NODE_ENV === "production") {
			throw new Error("Envio de e-mail sem configuração em produção.");
		}
		console.info(`\n[Meu Canto] Código de acesso: ${codigo}\n`);
		return;
	}

	const { error } = await new Resend(env.RESEND_API_KEY).emails.send({
		from: env.EMAIL_REMETENTE,
		to: email,
		subject: `${codigo} é o seu código do Meu Canto`,
		text: [
			`Seu código para entrar no Meu Canto é ${codigo}.`,
			`Ele vale por ${validadeEmMinutos} minutos.`,
			"Se você não pediu este código, pode ignorar este e-mail.",
		].join("\n\n"),
		html: `<div style="font-family:Arial,sans-serif;font-size:18px;line-height:1.5;color:#2b2622">
<p>Seu código para entrar no Meu Canto é:</p>
<p style="font-size:36px;font-weight:bold;letter-spacing:6px;margin:16px 0">${codigo}</p>
<p>Ele vale por ${validadeEmMinutos} minutos.</p>
<p style="font-size:15px;color:#6b625a">Se você não pediu este código, pode ignorar este e-mail.</p>
</div>`,
	});

	// O Resend devolve o erro em vez de lançá-lo.
	if (error) throw new Error(`Resend: ${error.name}: ${error.message}`);
}
