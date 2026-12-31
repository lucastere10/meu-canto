import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";
import { consultaAmbiente } from "../../../lib/ambientes";

// As ideias agora são de cada foto e moram na tela dela. Este endereço continua
// valendo para quem o guardou, e sem foto leva à mais recente.
export const Route = createFileRoute("/app/ambientes/$ambienteId/conversa")({
	validateSearch: z.object({ foto: z.uuid().optional().catch(undefined) }),
	loaderDeps: ({ search }) => ({ foto: search.foto }),
	loader: async ({ context, params, deps }) => {
		const { ambienteId } = params;
		const { fotos } = await context.queryClient.fetchQuery(
			consultaAmbiente(ambienteId),
		);
		const foto = fotos.find(({ id }) => id === deps.foto) ?? fotos[0];
		if (!foto) {
			throw redirect({
				to: "/app/ambientes/$ambienteId",
				params: { ambienteId },
				replace: true,
			});
		}
		throw redirect({
			to: "/app/ambientes/$ambienteId/fotos/$imagemId",
			params: { ambienteId, imagemId: foto.id },
			search: { ver: "ideias" },
			replace: true,
		});
	},
});
