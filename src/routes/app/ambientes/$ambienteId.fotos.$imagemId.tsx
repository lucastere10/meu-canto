import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { estiloLink } from "../../../components/botao";
import { Excluir } from "../../../components/excluir";
import { IconeConversa } from "../../../components/icones";
import { PedidoDeFoto } from "../../../components/pedido-de-foto";
import { PedirMudanca } from "../../../components/pedir-mudanca";
import { Tela, Voltar } from "../../../components/tela";
import { excluirFotoFn } from "../../../lib/ambientes";
import { consultaEstilos } from "../../../lib/estilos";
import { consultaFoto } from "../../../lib/geracoes";
import {
	contarVersoes,
	enderecoDaFoto,
	escreverData,
} from "../../../lib/texto";

export const Route = createFileRoute(
	"/app/ambientes/$ambienteId/fotos/$imagemId",
)({
	loader: ({ context, params }) =>
		Promise.all([
			context.queryClient.fetchQuery(consultaFoto(params.imagemId)),
			context.queryClient.fetchQuery(consultaEstilos),
		]),
	head: () => ({ meta: [{ title: "Foto | Meu Canto" }] }),
	component: PaginaDaFoto,
});

function PaginaDaFoto() {
	const { imagemId } = Route.useParams();
	const { data: foto } = useSuspenseQuery(consultaFoto(imagemId));
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const excluir = useServerFn(excluirFotoFn);
	const [pedidosFeitos, setPedidosFeitos] = useState(0);
	const { ambiente, geracoes } = foto;

	// Leva até o pedido que acabou de começar, já com ele na tela.
	useEffect(() => {
		if (pedidosFeitos === 0) return;
		document.getElementById("versoes")?.scrollIntoView();
	}, [pedidosFeitos]);
	const totalDeVersoes = geracoes.reduce(
		(soma, geracao) => soma + geracao.versoes.length,
		0,
	);

	return (
		<Tela
			topo={
				<Voltar
					to="/app/ambientes/$ambienteId"
					params={{ ambienteId: ambiente.id }}
				>
					{ambiente.nome}
				</Voltar>
			}
		>
			<h1 className="mt-3 mb-4 text-[1.625rem]">
				Foto de {escreverData(foto.criadoEm)}
			</h1>
			<div className="grid gap-x-10 gap-y-8 lg:grid-cols-2">
				<div className="flex flex-col gap-6">
					<img
						src={enderecoDaFoto(foto.id, "original")}
						alt={`${ambiente.nome}, como está hoje`}
						width={foto.largura}
						height={foto.altura}
						className="h-auto max-h-[60dvh] w-auto max-w-full self-center rounded-canto bg-tinta/40 lg:self-start"
					/>
					<PedirMudanca
						baseId={foto.id}
						rotulo="O que você quer mudar aqui?"
						acao="Criar opções"
						comSugestoes
						aoPedir={() => setPedidosFeitos((total) => total + 1)}
					/>
					<Link
						to="/app/ambientes/$ambienteId/conversa"
						params={{ ambienteId: ambiente.id }}
						search={{ foto: foto.id }}
						className={`${estiloLink} self-start`}
					>
						<IconeConversa />
						Não sabe o que pedir? Peça ideias
					</Link>
				</div>
				{geracoes.length > 0 && (
					<section
						id="versoes"
						aria-labelledby="titulo-versoes"
						className="flex scroll-mt-4 flex-col gap-3.5"
					>
						<h2 id="titulo-versoes" className="text-[1.625rem]">
							Versões
						</h2>
						{geracoes.map((geracao) => (
							<PedidoDeFoto key={geracao.id} foto={foto} geracao={geracao} />
						))}
					</section>
				)}
			</div>
			<div className="mt-24 flex flex-col sm:self-start">
				<Excluir
					rotulo="Excluir foto"
					pergunta={
						totalDeVersoes === 0
							? "Excluir esta foto? Não dá para desfazer."
							: `Excluir esta foto e ${contarVersoes(totalDeVersoes)} criada${totalDeVersoes === 1 ? "" : "s"} a partir dela? Não dá para desfazer.`
					}
					aoConfirmar={async () => {
						await excluir({ data: { imagemId } });
						await navigate({
							to: "/app/ambientes/$ambienteId",
							params: { ambienteId: ambiente.id },
							replace: true,
						});
						queryClient.removeQueries({ queryKey: ["fotos", imagemId] });
						await queryClient.invalidateQueries({ queryKey: ["ambientes"] });
					}}
				/>
			</div>
		</Tela>
	);
}
