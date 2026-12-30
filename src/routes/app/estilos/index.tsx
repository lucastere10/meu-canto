import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { estilos as estilosDeBotao } from "../../../components/botao";
import { Tela, Voltar } from "../../../components/tela";
import { consultaEstilos } from "../../../lib/estilos";
import { prontosSemRepetir } from "../../../lib/estilos-prontos";

export const Route = createFileRoute("/app/estilos/")({
	loader: ({ context }) => context.queryClient.fetchQuery(consultaEstilos),
	head: () => ({ meta: [{ title: "Estilos | Meu Canto" }] }),
	component: Estilos,
});

const cartao =
	"block rounded-canto bg-feltro px-3.5 py-3 transition-colors duration-150 hover:bg-feltro-claro";

function Estilos() {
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
			<h1 className="mt-3 mb-4 text-[2.125rem]">Estilos</h1>
			<p className="mb-6 max-w-md text-xl">
				Escolha um deles ao pedir uma mudança em qualquer foto. Toque em um
				estilo para deixar do seu jeito.
			</p>
			<ul className="flex flex-col gap-3.5">
				{estilos.map((estilo) => (
					<li key={estilo.id}>
						<Link
							to="/app/estilos/$estiloId"
							params={{ estiloId: estilo.id }}
							className={cartao}
						>
							<Conteudo {...estilo} />
						</Link>
					</li>
				))}
				{prontosSemRepetir(estilos).map((pronto) => (
					<li key={pronto.id}>
						<Link
							to="/app/estilos/novo"
							search={{ pronto: pronto.id }}
							className={cartao}
						>
							<Conteudo {...pronto} etiqueta="Já vem pronto" />
						</Link>
					</li>
				))}
			</ul>
		</Tela>
	);
}

function Conteudo({
	nome,
	descricao,
	etiqueta,
}: {
	nome: string;
	descricao: string;
	etiqueta?: string;
}) {
	return (
		<>
			<h2 className="text-[1.625rem] break-words">{nome}</h2>
			{etiqueta && (
				<p className="mt-1 text-[1.0625rem] font-semibold">{etiqueta}</p>
			)}
			<p className="mt-1 break-words text-linha-suave">{descricao}</p>
		</>
	);
}
