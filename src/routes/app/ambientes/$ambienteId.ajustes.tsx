import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Excluir } from "../../../components/excluir";
import { FormularioDeNome } from "../../../components/formulario-de-nome";
import { Tela, Voltar } from "../../../components/tela";
import {
	consultaAmbiente,
	excluirAmbienteFn,
	renomearAmbienteFn,
} from "../../../lib/ambientes";

export const Route = createFileRoute("/app/ambientes/$ambienteId/ajustes")({
	loader: ({ context, params }) =>
		context.queryClient.fetchQuery(consultaAmbiente(params.ambienteId)),
	head: () => ({ meta: [{ title: "Ajustes | Meu Canto" }] }),
	component: Ajustes,
});

function Ajustes() {
	const { ambienteId } = Route.useParams();
	const { data: ambiente } = useSuspenseQuery(consultaAmbiente(ambienteId));
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const renomear = useServerFn(renomearAmbienteFn);
	const excluir = useServerFn(excluirAmbienteFn);
	const total = ambiente.fotos.length;

	return (
		<Tela
			largura="estreita"
			topo={
				<Voltar to="/app/ambientes/$ambienteId" params={{ ambienteId }}>
					{ambiente.nome}
				</Voltar>
			}
		>
			<h1 className="mt-4 mb-6 text-[2.125rem]">Ajustes</h1>
			<FormularioDeNome
				rotulo="Nome do ambiente"
				inicial={ambiente.nome}
				acao={{ parado: "Salvar nome", ocupado: "Salvando..." }}
				aoEnviar={async (nome) => {
					await renomear({ data: { ambienteId, nome } });
					await queryClient.invalidateQueries({ queryKey: ["ambientes"] });
					await navigate({
						to: "/app/ambientes/$ambienteId",
						params: { ambienteId },
					});
				}}
			/>
			{/* Longe do botão de salvar, para não ser tocado por engano. */}
			<div className="mt-24 flex flex-col">
				<Excluir
					rotulo="Excluir ambiente"
					pergunta={
						total === 0
							? `Excluir ${ambiente.nome}? Não dá para desfazer.`
							: `Excluir ${ambiente.nome} e ${total === 1 ? "a foto dele" : `as ${total} fotos dele`}? Não dá para desfazer.`
					}
					aoConfirmar={async () => {
						await excluir({ data: { ambienteId } });
						await queryClient.invalidateQueries({
							queryKey: ["ambientes"],
							exact: true,
						});
						await navigate({ to: "/app", replace: true });
						queryClient.removeQueries({ queryKey: ["ambientes", ambienteId] });
					}}
				/>
			</div>
		</Tela>
	);
}
