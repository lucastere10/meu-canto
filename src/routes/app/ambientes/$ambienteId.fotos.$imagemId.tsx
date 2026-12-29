import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Excluir } from "../../../components/excluir";
import { Tela, Voltar } from "../../../components/tela";
import { consultaAmbiente, excluirFotoFn } from "../../../lib/ambientes";
import { enderecoDaFoto, escreverData } from "../../../lib/texto";

export const Route = createFileRoute(
	"/app/ambientes/$ambienteId/fotos/$imagemId",
)({
	loader: async ({ context, params }) => {
		const ambiente = await context.queryClient.fetchQuery(
			consultaAmbiente(params.ambienteId),
		);
		if (!ambiente.fotos.some((foto) => foto.id === params.imagemId)) {
			throw notFound();
		}
	},
	head: () => ({ meta: [{ title: "Foto | Meu Canto" }] }),
	component: PaginaDaFoto,
});

function PaginaDaFoto() {
	const { ambienteId, imagemId } = Route.useParams();
	const { data: ambiente } = useSuspenseQuery(consultaAmbiente(ambienteId));
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const excluir = useServerFn(excluirFotoFn);
	const foto = ambiente.fotos.find((item) => item.id === imagemId);
	if (!foto) return null;

	return (
		<Tela
			topo={
				<Voltar to="/app/ambientes/$ambienteId" params={{ ambienteId }}>
					{ambiente.nome}
				</Voltar>
			}
		>
			<h1 className="mt-3 mb-4 text-[1.625rem]">
				Foto de {escreverData(foto.criadoEm)}
			</h1>
			<img
				src={enderecoDaFoto(foto.id, "original")}
				alt={`Foto de ${ambiente.nome}`}
				width={foto.largura}
				height={foto.altura}
				className="h-auto max-h-[75dvh] w-auto max-w-full self-center rounded-canto bg-tinta/40"
			/>
			<div className="mt-16 flex flex-col sm:self-start">
				<Excluir
					rotulo="Excluir foto"
					pergunta="Excluir esta foto? Não dá para desfazer."
					aoConfirmar={async () => {
						await excluir({ data: { imagemId } });
						await navigate({
							to: "/app/ambientes/$ambienteId",
							params: { ambienteId },
							replace: true,
						});
						await queryClient.invalidateQueries({ queryKey: ["ambientes"] });
					}}
				/>
			</div>
		</Tela>
	);
}
