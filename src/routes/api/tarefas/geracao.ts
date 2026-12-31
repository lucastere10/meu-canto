import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { executarAgora, obterFila } from "../../../server/fila.server";
import { anotar } from "../../../server/registro.server";

const esquema = z.object({ geracaoId: z.uuid() });

// Chamada pelo Cloud Tasks. Se algo inesperado falhar, a resposta é 500 e ele
// tenta de novo; uma geração já atendida não é repetida.
export const Route = createFileRoute("/api/tarefas/geracao")({
	server: {
		handlers: {
			POST: async ({ request }) => {
				const corpo = esquema.safeParse(await request.json().catch(() => null));
				if (
					!corpo.success ||
					!obterFila()?.conferir(
						corpo.data.geracaoId,
						request.headers.get("x-assinatura"),
					)
				) {
					return new Response(null, { status: 403 });
				}
				anotar({ geracao: corpo.data.geracaoId });
				await executarAgora(corpo.data.geracaoId);
				return new Response(null, { status: 204 });
			},
		},
	},
});
