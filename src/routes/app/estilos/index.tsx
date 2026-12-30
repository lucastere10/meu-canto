import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { estilos as estilosDeBotao } from "../../../components/botao";
import { Tela, Voltar } from "../../../components/tela";
import { consultaEstilos } from "../../../lib/estilos";

export const Route = createFileRoute("/app/estilos/")({
	loader: ({ context }) => context.queryClient.fetchQuery(consultaEstilos),
	head: () => ({ meta: [{ title: "Estilos | Meu Canto" }] }),
	component: SeusEstilos,
});

function SeusEstilos() {
	const { data: estilos } = useSuspenseQuery(consultaEstilos);
	return (
		<Tela
			estreita
			topo={<Voltar to="/app">Seus ambientes</Voltar>}
			acoes={
				<Link
					to="/app/estilos/novo"
					className={`${estilosDeBotao.principal} w-full sm:w-auto`}
				>
					Novo estilo
				</Link>
			}
		>
			<h1 className="mt-3 mb-4 text-[2.125rem]">Seus estilos</h1>
			{estilos.length === 0 ? (
				<p className="max-w-md text-xl">
					Guarde aqui os jeitos de decorar de que você gosta, para usar em
					qualquer ambiente. Você também pode guardar um a partir de uma versão
					que ficou bonita.
				</p>
			) : (
				<ul className="flex flex-col gap-3.5">
					{estilos.map((estilo) => (
						<li key={estilo.id}>
							<Link
								to="/app/estilos/$estiloId"
								params={{ estiloId: estilo.id }}
								className="block rounded-canto bg-feltro px-3.5 py-3 transition-colors duration-150 hover:bg-feltro-claro"
							>
								<h2 className="text-[1.625rem] break-words">{estilo.nome}</h2>
								<p className="mt-1 break-words text-linha-suave">
									{estilo.descricao}
								</p>
							</Link>
						</li>
					))}
				</ul>
			)}
		</Tela>
	);
}
