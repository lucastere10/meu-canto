import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Botao } from "../../components/botao";
import { IconeInstalar, IconeSair } from "../../components/icones";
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
	const { lugar, instalar } = useInstalar();
	const [comoInstalar, setComoInstalar] = useState("");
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
		<Tela largura="estreita" topo={<Voltar to="/app">Seus ambientes</Voltar>}>
			<h1 className="mt-4 mb-6 text-[2.125rem]">Conta</h1>
			<p className="text-linha-suave">Você entrou com o e-mail</p>
			<p className="mb-8 text-xl break-words">{usuario.email}</p>
			{lugar === "navegador" && (
				<Botao onClick={async () => setComoInstalar(await instalar())}>
					<IconeInstalar />
					<span className="pointer-fine:hidden">Instalar no celular</span>
					<span className="hidden pointer-fine:inline">
						Instalar no computador
					</span>
				</Botao>
			)}
			<output className="block bg-feltro text-xl not-empty:mt-3 not-empty:px-4 not-empty:py-3.5">
				{lugar === "instalado"
					? "Instalado. Agora é só abrir pelo ícone."
					: lugar === "navegador" && comoInstalar}
			</output>
			<Botao
				estilo="secundario"
				className="mt-3"
				disabled={estado === "saindo"}
				onClick={sair}
			>
				<IconeSair />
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
