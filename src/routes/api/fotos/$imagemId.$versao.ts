import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import {
	obterArmazenamento,
	VERSOES,
} from "../../../server/armazenamento.server";
import { lerUsuarioDaSessao } from "../../../server/sessao.server";

const parametros = z.object({ imagemId: z.uuid(), versao: z.enum(VERSOES) });

export const Route = createFileRoute("/api/fotos/$imagemId/$versao")({
	server: {
		handlers: {
			GET: async ({ request, params }) => {
				const usuario = await lerUsuarioDaSessao(request.headers);
				if (!usuario) return new Response(null, { status: 401 });

				const pedido = parametros.safeParse(params);
				const conteudo =
					pedido.success &&
					(await obterArmazenamento().abrir(
						usuario.id,
						pedido.data.imagemId,
						pedido.data.versao,
					));
				if (!conteudo) return new Response(null, { status: 404 });

				return new Response(conteudo, {
					headers: {
						"content-type": "image/jpeg",
						"x-content-type-options": "nosniff",
						// A foto nunca muda; guardar no aparelho economiza tráfego do Neon.
						"cache-control": "private, max-age=31536000, immutable",
					},
				});
			},
		},
	},
});
