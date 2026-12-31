import { useQueryClient } from "@tanstack/react-query";
import {
	createFileRoute,
	Link,
	redirect,
	useRouter,
} from "@tanstack/react-router";
import { type FormEvent, useState } from "react";
import { Botao, estiloCampo, estilos } from "../components/botao";
import { IconeTrocar, IconeVoltar } from "../components/icones";
import { Panos } from "../components/tecido";
import { authCliente } from "../lib/auth-cliente";
import { buscarUsuario } from "../lib/sessao";

export const Route = createFileRoute("/entrar")({
	beforeLoad: async () => {
		if (await buscarUsuario()) throw redirect({ to: "/app" });
	},
	head: () => ({ meta: [{ title: "Entrar | Meu Canto" }] }),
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
		<main className="relative grid min-h-dvh grid-rows-[auto_1fr] lg:grid-cols-[7fr_5fr] lg:grid-rows-1">
			<div className="h-52 px-4 pt-16 lg:h-dvh lg:px-0 lg:pt-0 lg:pl-14">
				<Panos soltos={etapa === "codigo" ? codigo.length : undefined} />
			</div>
			<Link
				to="/"
				className="absolute top-0 left-0 flex min-h-16 w-full items-center bg-garrafa px-4 font-nome text-[1.625rem] lg:w-auto lg:pr-10 lg:pl-14"
			>
				Meu Canto
			</Link>
			<form
				onSubmit={enviarFormulario}
				className="mx-auto flex w-full max-w-md flex-col gap-5 px-4 pt-9 pb-8 lg:max-w-lg lg:self-center lg:px-14 lg:pt-8"
			>
				{etapa === "email" ? (
					<>
						<h1 className="text-[2.125rem]">
							<label htmlFor="email">Qual é o seu e-mail?</label>
						</h1>
						<input
							key="email"
							id="email"
							type="email"
							autoComplete="email"
							required
							value={email}
							onChange={(evento) => setEmail(evento.target.value)}
							aria-describedby="convite"
							className={estiloCampo}
						/>
						<Botao type="submit" disabled={ocupado}>
							{ocupado ? "Enviando..." : "Receber código"}
						</Botao>
						<p id="convite" className="text-linha-suave">
							Você entra com um código, sem senha. Só para convidados.
						</p>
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
						<div className="flex items-center gap-3">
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
								className={`${estiloCampo} min-w-0 flex-1 text-center text-3xl! tracking-[0.2em] tabular-nums`}
							/>
							<Botao type="submit" disabled={ocupado} className="self-center!">
								{ocupado ? "Abrindo" : "Entrar"}
							</Botao>
						</div>
						<div className="flex flex-wrap gap-x-7">
							<button
								type="button"
								disabled={ocupado}
								onClick={async () => {
									if (await pedirCodigo()) setAviso("Pedimos um novo código.");
								}}
								className={estilos.secundario}
							>
								<IconeTrocar />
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
								className={estilos.secundario}
							>
								<IconeVoltar />
								Trocar e-mail
							</button>
						</div>
					</>
				)}
				<div aria-live="polite" className="text-lg">
					{erro && <p className="text-aviso">{erro}</p>}
					{aviso && <p>{aviso}</p>}
				</div>
			</form>
		</main>
	);
}
