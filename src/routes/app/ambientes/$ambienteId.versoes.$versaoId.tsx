import { createFileRoute, redirect } from "@tanstack/react-router";
import { consultaVersao } from "../../../lib/geracoes";

// As versões moram na tela da foto. Este endereço continua valendo para quem o
// guardou.
export const Route = createFileRoute(
	"/app/ambientes/$ambienteId/versoes/$versaoId",
)({
	loader: async ({ context, params }) => {
		const { id, ambiente, foto } = await context.queryClient.fetchQuery(
			consultaVersao(params.versaoId),
		);
		throw redirect({
			to: "/app/ambientes/$ambienteId/fotos/$imagemId",
			params: { ambienteId: ambiente.id, imagemId: foto.id },
			search: { versao: id },
			replace: true,
		});
	},
});
