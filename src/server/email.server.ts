import { type CreateEmailOptions, Resend } from "resend";
import type { Env } from "./env.server";
import { mascararEmail, medir, registrar } from "./registro.server";

type Configuracao = Pick<
	Env,
	"NODE_ENV" | "RESEND_API_KEY" | "EMAIL_REMETENTE"
>;

type Mensagem = {
	to: string;
	subject: string;
	text: string;
	html?: string;
	replyTo?: string;
};

// Em desenvolvimento, nenhum e-mail sai, mesmo com a chave do Resend no .env: o
// texto aparece no terminal.
async function enviar(
	env: Configuracao,
	operacao: string,
	mensagem: Mensagem,
	noTerminal: string,
) {
	if (env.NODE_ENV !== "production") {
		console.info(`\n[Meu Canto] ${noTerminal}\n`);
		return;
	}
	if (!env.RESEND_API_KEY || !env.EMAIL_REMETENTE) {
		throw new Error("Envio de e-mail sem configuração em produção.");
	}
	const resend = new Resend(env.RESEND_API_KEY);
	const completa: CreateEmailOptions = {
		from: env.EMAIL_REMETENTE,
		...mensagem,
	};
	await medir("email", operacao, async () => {
		const { data, error } = await resend.emails.send(completa);
		// O Resend devolve o erro em vez de lançá-lo.
		if (error) throw new Error(`Resend: ${error.name}: ${error.message}`);
		registrar.info("email.enviado", {
			operacao,
			para: mascararEmail(mensagem.to),
			// Com este número, dá para achar a entrega no painel do Resend.
			resend_id: data?.id,
		});
	});
}

export function enviarCodigo(
	env: Configuracao,
	email: string,
	codigo: string,
	validadeEmMinutos: number,
) {
	return enviar(
		env,
		"enviar código",
		{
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
		},
		`Código de acesso: ${codigo}`,
	);
}

export type Contato = { nome: string; email: string; mensagem: string };

// Só texto: o que um desconhecido escreve não vira HTML no seu e-mail.
export function enviarContato(
	env: Configuracao,
	para: string,
	{ nome, email, mensagem }: Contato,
) {
	const umaLinha = nome.replace(/\s+/g, " ");
	return enviar(
		env,
		"enviar contato",
		{
			to: para,
			replyTo: email,
			subject: `Meu Canto: mensagem de ${umaLinha}`,
			text: `${mensagem}\n\n--\n${umaLinha}\n${email}\nEnviado pela página do Meu Canto. Responda a este e-mail para falar com a pessoa.`,
		},
		`Contato de ${umaLinha} (${email}): ${mensagem}`,
	);
}
