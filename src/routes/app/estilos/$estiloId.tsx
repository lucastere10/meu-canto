import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Excluir } from "../../../components/excluir";
import { FormularioDeEstilo } from "../../../components/formulario-de-estilo";
import { Tela, Voltar } from "../../../components/tela";
import {
	consultaEstilos,
	excluirEstiloFn,
	mudarEstiloFn,
} from "../../../lib/estilos";

export const Route = createFileRoute("/app/estilos/$estiloId")({
	loader: async ({ context, params }) => {
		const estilos = await context.queryClient.fetchQuery(consultaEstilos);
		if (!estilos.some(({ id }) => id === params.estiloId)) throw notFound();
	},
	head: () => ({ meta: [{ title: "Estilo | Meu Canto" }] }),
	component: PaginaDoEstilo,
});

function PaginaDoEstilo() {
	const { estiloId } = Route.useParams();
	const { data: estilos } = useSuspenseQuery(consultaEstilos);
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const mudar = useServerFn(mudarEstiloFn);
	const excluir = useServerFn(excluirEstiloFn);
	const estilo = estilos.find(({ id }) => id === estiloId);
	if (!estilo) return null;

	async function voltarParaLista() {
		await navigate({ to: "/app/estilos", replace: true });
		await queryClient.invalidateQueries({ queryKey: ["estilos"] });
	}

	return (
		<Tela largura="estreita" topo={<Voltar to="/app/estilos">Estilos</Voltar>}>
			<h1 className="mt-3 mb-4 text-[2.125rem]">Mudar estilo</h1>
			<FormularioDeEstilo
				inicial={estilo}
				acao="Salvar"
				aoEnviar={async (dados) => {
					await mudar({ data: { ...dados, estiloId } });
					await voltarParaLista();
				}}
			/>
			<div className="mt-24 flex flex-col">
				<Excluir
					rotulo="Excluir estilo"
					pergunta={`Excluir o estilo ${estilo.nome}? As versões criadas com ele continuam.`}
					aoConfirmar={async () => {
						await excluir({ data: { estiloId } });
						await voltarParaLista();
					}}
				/>
			</div>
		</Tela>
	);
}
