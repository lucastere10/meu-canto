import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { obterBanco } from "../server/db/conexao.server";
import { enfileirarGeracao } from "../server/fila.server";
import {
	marcarFavorita,
	obterFoto,
	obterVersao,
	pedirGeracao,
	repetirGeracao,
} from "../server/geracoes.server";
import { lerLimites } from "../server/limites.server";
import { lerConfigDeImagem } from "../server/openai.server";
import { registrar } from "../server/registro.server";
import { IDS_PRONTOS } from "./estilos-prontos";
import { exigirUsuario } from "./sessao";

export const TAMANHO_DO_PEDIDO = 1000;
// Várias ideias da conversa em um pedido só passam do que se escreve à mão.
const TAMANHO_COM_IDEIAS = 3000;

// Sem a chave da OpenAI, avisa antes de gravar um pedido que não vai andar.
function podeGerar() {
	try {
		lerConfigDeImagem(process.env);
		return true;
	} catch (erro) {
		registrar.erro("geracao.sem_configuracao", {}, erro);
		return false;
	}
}

export const pedirGeracaoFn = createServerFn({ method: "POST" })
	.middleware([exigirUsuario])
	.validator(
		z
			.object({
				baseId: z.uuid(),
				pedido: z.string().trim().max(TAMANHO_COM_IDEIAS),
				resumo: z.string().trim().min(1).max(500).optional(),
				estiloId: z.union([z.uuid(), z.enum(IDS_PRONTOS)]).optional(),
			})
			.refine(({ pedido, estiloId }) => pedido || estiloId),
	)
	.handler(async ({ context, data }) => {
		if (!podeGerar()) return { ok: false, motivo: "indisponivel" } as const;
		const resultado = await pedirGeracao(
			obterBanco(),
			context.usuarioId,
			data,
			lerLimites(process.env),
		);
		if (resultado.ok) await enfileirarGeracao(resultado.geracaoId);
		return resultado;
	});

export const repetirGeracaoFn = createServerFn({ method: "POST" })
	.middleware([exigirUsuario])
	.validator(z.object({ geracaoId: z.uuid() }))
	.handler(async ({ context, data }) => {
		if (!podeGerar()) return { ok: false, motivo: "indisponivel" } as const;
		const resultado = await repetirGeracao(
			obterBanco(),
			context.usuarioId,
			data.geracaoId,
			lerLimites(process.env).mensal,
		);
		if (resultado.ok) await enfileirarGeracao(resultado.geracaoId);
		return resultado;
	});

export const obterFotoFn = createServerFn({ method: "GET" })
	.middleware([exigirUsuario])
	.validator(z.object({ fotoId: z.string() }))
	.handler(async ({ context, data }) => {
		const id = z.uuid().safeParse(data.fotoId);
		const foto =
			id.success && (await obterFoto(obterBanco(), context.usuarioId, id.data));
		if (!foto) throw notFound();
		return foto;
	});

export const obterVersaoFn = createServerFn({ method: "GET" })
	.middleware([exigirUsuario])
	.validator(z.object({ versaoId: z.string() }))
	.handler(async ({ context, data }) => {
		const id = z.uuid().safeParse(data.versaoId);
		const versao =
			id.success &&
			(await obterVersao(obterBanco(), context.usuarioId, id.data));
		if (!versao) throw notFound();
		return versao;
	});

export const marcarFavoritaFn = createServerFn({ method: "POST" })
	.middleware([exigirUsuario])
	.validator(z.object({ versaoId: z.uuid(), favorita: z.boolean() }))
	.handler(({ context, data }) =>
		marcarFavorita(
			obterBanco(),
			context.usuarioId,
			data.versaoId,
			data.favorita,
		),
	);

// Pergunta ao servidor só enquanto houver algo em andamento. Com a tela do
// celular apagada, a consulta para; ao voltar, a resposta chega na hora.
export const INTERVALO_DE_CONSULTA = 2000;

export const emAndamento = (status: string) =>
	status === "pendente" || status === "gerando";

export const consultaFoto = (fotoId: string) =>
	queryOptions({
		queryKey: ["fotos", fotoId],
		queryFn: () => obterFotoFn({ data: { fotoId } }),
		refetchOnWindowFocus: "always",
		refetchInterval: ({ state }) =>
			state.data?.geracoes.some(({ status }) => emAndamento(status))
				? INTERVALO_DE_CONSULTA
				: false,
	});

export const consultaVersao = (versaoId: string) =>
	queryOptions({
		queryKey: ["versoes", versaoId],
		queryFn: () => obterVersaoFn({ data: { versaoId } }),
	});
