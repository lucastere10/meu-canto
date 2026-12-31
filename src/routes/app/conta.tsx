import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Botao } from "../../components/botao";
import { Tela, Voltar } from "../../components/tela";
import { authCliente } from "../../lib/auth-cliente";
import { useInstalar } from "../../lib/instalacao";

export const Route = createFileRoute("/app/conta")({
	head: () => ({ meta: [{ title: "Conta | Meu Canto" }] }),
	component: Conta,
});

function Conta() {
	const { usuario } = Route.useRouteContext();
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const instalar = useInstalar();
	const [estado, setEstado] = useState<"parado" | "saindo" | "erro">("parado");

	async function sair() {
		setEstado("saindo");
		const { error } = await authCliente.signOut();
		if (error) {
			setEstado("erro");
			return;
		}
		// Limpa antes de sair, para nada ficar à vista de quem entrar depois.
		queryClient.clear();
		await navigate({ to: "/entrar" });
	}

	return (
		<Tela estreita topo={<Voltar to="/app">Seus ambientes</Voltar>}>
			<h1 className="mt-4 mb-6 text-[2.125rem]">Conta</h1>
			<p className="text-linha-suave">Você entrou com o e-mail</p>
			<p className="mb-8 text-xl break-words">{usuario.email}</p>
			{instalar && (
				<div className="mb-8 flex flex-col gap-3.5">
					<p>Com o Meu Canto na tela inicial, ele abre com um toque só.</p>
					<Botao className="sm:self-start" onClick={instalar}>
						Instalar neste aparelho
					</Botao>
				</div>
			)}
			<Botao
				estilo="secundario"
				className="sm:self-start"
				disabled={estado === "saindo"}
				onClick={sair}
			>
				{estado === "saindo" ? "Saindo..." : "Sair"}
			</Botao>
			{estado === "erro" && (
				<p role="alert" className="mt-4 text-aviso">
					Não foi possível sair. Confira a internet e tente de novo.
				</p>
			)}
		</Tela>
	);
}
