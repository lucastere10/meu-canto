import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { type FormEvent, useState } from "react";
import { Botao, estiloCampo, estiloLink } from "../components/botao";
import { authCliente } from "../lib/auth-cliente";
import { buscarUsuario } from "../lib/sessao";

export const Route = createFileRoute("/entrar")({
	beforeLoad: async () => {
		if (await buscarUsuario()) throw redirect({ to: "/app" });
	},
	component: Entrar,
});

const MUITAS_TENTATIVAS =
	"Foram muitas tentativas. Espere um minuto e tente de novo.";
const SEM_CONEXAO =
	"Algo deu errado do nosso lado. Confira a internet e tente de novo.";

function mensagemDeErro(status: number, codigo?: string) {
	if (status === 429) return MUITAS_TENTATIVAS;
	if (codigo === "OTP_EXPIRED") return "Este código venceu. Peça um novo.";
	if (codigo === "TOO_MANY_ATTEMPTS") {
		return "Este código foi digitado errado muitas vezes. Peça um novo.";
	}
	if (codigo === "INVALID_OTP") {
		return "O código não confere. Olhe o e-mail mais recente e digite de novo.";
	}
	return SEM_CONEXAO;
}

function Entrar() {
	const router = useRouter();
	const queryClient = useQueryClient();
	const [email, setEmail] = useState("");
	const [codigo, setCodigo] = useState("");
	const [etapa, setEtapa] = useState<"email" | "codigo">("email");
	const [ocupado, setOcupado] = useState(false);
	const [erro, setErro] = useState("");
	const [aviso, setAviso] = useState("");

	async function pedirCodigo() {
		setOcupado(true);
		setErro("");
		setAviso("");
		const { error } = await authCliente.emailOtp.sendVerificationOtp({
			email: email.trim(),
			type: "sign-in",
		});
		setOcupado(false);
		if (error) {
			setErro(mensagemDeErro(error.status, error.code));
			return false;
		}
		setCodigo("");
		setEtapa("codigo");
		return true;
	}

	async function entrar(valor: string) {
		setOcupado(true);
		setErro("");
		setAviso("");
		const { error } = await authCliente.signIn.emailOtp({
			email: email.trim(),
			otp: valor,
		});
		if (error) {
			setOcupado(false);
			setCodigo("");
			setErro(mensagemDeErro(error.status, error.code));
			return;
		}
		queryClient.clear();
		await router.navigate({ to: "/app" });
	}

	function enviarFormulario(evento: FormEvent) {
		evento.preventDefault();
		if (ocupado) return;
		if (etapa === "email") void pedirCodigo();
		else void entrar(codigo);
	}

	function digitarCodigo(texto: string) {
		const digitos = texto.replace(/\D/g, "").slice(0, 6);
		setCodigo(digitos);
		if (digitos.length === 6 && digitos !== codigo && !ocupado) {
			void entrar(digitos);
		}
	}

	return (
		<main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-12">
			<form onSubmit={enviarFormulario} className="flex flex-col gap-5">
				{etapa === "email" ? (
					<>
						<h1 className="text-[2.125rem]">Entrar</h1>
						<label htmlFor="email" className="text-xl">
							Qual é o seu e-mail?
						</label>
						<input
							key="email"
							id="email"
							type="email"
							autoComplete="email"
							required
							value={email}
							onChange={(evento) => setEmail(evento.target.value)}
							className={estiloCampo}
						/>
						<Botao type="submit" disabled={ocupado}>
							{ocupado ? "Enviando..." : "Receber código"}
						</Botao>
					</>
				) : (
					<>
						<h1 className="text-[2.125rem]">Digite o código</h1>
						<label
							htmlFor="codigo"
							className="text-xl leading-relaxed break-words"
						>
							Se <strong>{email.trim()}</strong> tiver acesso, um código de 6
							números chega em instantes.
						</label>
						<input
							key="codigo"
							id="codigo"
							type="text"
							inputMode="numeric"
							autoComplete="one-time-code"
							required
							pattern="[0-9]{6}"
							title="Os 6 números do código"
							// biome-ignore lint/a11y/noAutofocus: a pessoa acabou de pedir o código para digitar aqui
							autoFocus
							value={codigo}
							onChange={(evento) => digitarCodigo(evento.target.value)}
							className={`${estiloCampo} text-center text-3xl tracking-[0.2em] tabular-nums`}
						/>
						<Botao type="submit" disabled={ocupado}>
							{ocupado ? "Um instante..." : "Entrar"}
						</Botao>
						<div className="flex flex-wrap justify-between gap-x-6">
							<button
								type="button"
								disabled={ocupado}
								onClick={async () => {
									if (await pedirCodigo()) setAviso("Pedimos um novo código.");
								}}
								className={estiloLink}
							>
								Pedir novo código
							</button>
							<button
								type="button"
								disabled={ocupado}
								onClick={() => {
									setEtapa("email");
									setErro("");
									setAviso("");
								}}
								className={estiloLink}
							>
								Trocar e-mail
							</button>
						</div>
					</>
				)}
				<div aria-live="polite" className="min-h-14 text-lg">
					{erro && <p className="text-aviso">{erro}</p>}
					{aviso && <p>{aviso}</p>}
				</div>
			</form>
		</main>
	);
}
