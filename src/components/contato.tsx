import { useServerFn } from "@tanstack/react-start";
import { type FormEvent, useId, useState } from "react";
import { enviarContatoFn, TAMANHO_DA_MENSAGEM } from "../lib/publico";
import { MENSAGEM_DE_CONTATO } from "../lib/texto";
import { Botao, estiloCampo } from "./botao";

const EMAIL = /^\S+@\S+\.\S+$/;

export function Contato() {
	const id = useId();
	const enviar = useServerFn(enviarContatoFn);
	const [estado, setEstado] = useState<"parado" | "enviando" | "enviado">(
		"parado",
	);
	const [erro, setErro] = useState("");

	async function mandar(evento: FormEvent<HTMLFormElement>) {
		evento.preventDefault();
		if (estado !== "parado") return;
		const formulario = evento.currentTarget;
		const ler = (campo: string) =>
			String(new FormData(formulario).get(campo) ?? "").trim();
		const dados = {
			nome: ler("nome"),
			email: ler("email"),
			mensagem: ler("mensagem"),
			site: ler("site"),
		};
		const faltando = (["nome", "email", "mensagem"] as const).find(
			(campo) => !dados[campo],
		);
		const recusado = faltando ?? (EMAIL.test(dados.email) ? null : "email");
		if (recusado) {
			setErro(
				faltando
					? MENSAGEM_DE_CONTATO.faltando
					: MENSAGEM_DE_CONTATO.email_invalido,
			);
			formulario.querySelector<HTMLElement>(`[name=${recusado}]`)?.focus();
			return;
		}
		setEstado("enviando");
		setErro("");
		try {
			const resultado = await enviar({ data: dados });
			if (resultado.ok) return setEstado("enviado");
			setErro(MENSAGEM_DE_CONTATO[resultado.motivo]);
		} catch {
			setErro(MENSAGEM_DE_CONTATO.falhou);
		}
		setEstado("parado");
	}

	if (estado === "enviado") {
		return (
			<output className="block text-xl">
				<strong className="block font-nome text-[1.625rem] font-normal">
					Mensagem enviada
				</strong>
				Agradeço por escrever. A resposta chega pelo seu e-mail.
			</output>
		);
	}

	return (
		<form onSubmit={mandar} noValidate className="flex flex-col gap-5">
			<div className="grid gap-5 sm:grid-cols-2">
				<label className="flex flex-col gap-2 text-xl">
					Seu nome
					<input
						name="nome"
						autoComplete="name"
						maxLength={80}
						required
						className={estiloCampo}
					/>
				</label>
				<label className="flex flex-col gap-2 text-xl">
					Seu e-mail
					<input
						name="email"
						type="email"
						autoComplete="email"
						maxLength={200}
						required
						aria-describedby={`${id}-uso`}
						className={estiloCampo}
					/>
				</label>
			</div>
			<label className="flex flex-col gap-2 text-xl">
				Sua mensagem
				<textarea
					name="mensagem"
					rows={5}
					maxLength={TAMANHO_DA_MENSAGEM}
					required
					className={`${estiloCampo} field-sizing-content max-h-96 min-h-40! resize-none py-3.5 leading-normal`}
				/>
			</label>
			{/* Armadilha: invisível para pessoas, tentadora para robôs. */}
			<div className="absolute -left-[999rem]" aria-hidden="true">
				<label>
					Não preencha
					<input name="site" tabIndex={-1} autoComplete="off" />
				</label>
			</div>
			<p id={`${id}-uso`} className="text-linha-suave">
				Seu e-mail serve só para a resposta.
			</p>
			<p role="alert" className="text-aviso empty:hidden">
				{erro}
			</p>
			<Botao
				type="submit"
				disabled={estado === "enviando"}
				className="sm:self-start"
			>
				{estado === "enviando" ? "Enviando..." : "Enviar mensagem"}
			</Botao>
		</form>
	);
}
