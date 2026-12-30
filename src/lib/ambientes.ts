import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
	confirmarEnvio,
	criarAmbiente,
	excluirAmbiente,
	excluirFoto,
	iniciarEnvio,
	listarAmbientes,
	obterAmbiente,
	renomearAmbiente,
} from "../server/ambientes.server";
import { obterArmazenamento } from "../server/armazenamento.server";
import { obterBanco } from "../server/db/conexao.server";
import { INTERVALO_DE_CONSULTA } from "./geracoes";
import { exigirUsuario } from "./sessao";

export const TAMANHO_DO_NOME = 40;

const nome = z.string().trim().min(1).max(TAMANHO_DO_NOME);
const lado = z.number().int().min(1).max(10_000);

export const listarAmbientesFn = createServerFn({ method: "GET" })
	.middleware([exigirUsuario])
	.handler(({ context }) => listarAmbientes(obterBanco(), context.usuarioId));

export const obterAmbienteFn = createServerFn({ method: "GET" })
	.middleware([exigirUsuario])
	.validator(z.object({ ambienteId: z.string() }))
	.handler(async ({ context, data }) => {
		const id = z.uuid().safeParse(data.ambienteId);
		const ambiente =
			id.success &&
			(await obterAmbiente(obterBanco(), context.usuarioId, id.data));
		if (!ambiente) throw notFound();
		return ambiente;
	});

export const criarAmbienteFn = createServerFn({ method: "POST" })
	.middleware([exigirUsuario])
	.validator(z.object({ nome }))
	.handler(({ context, data }) =>
		criarAmbiente(obterBanco(), context.usuarioId, data.nome),
	);

export const renomearAmbienteFn = createServerFn({ method: "POST" })
	.middleware([exigirUsuario])
	.validator(z.object({ ambienteId: z.uuid(), nome }))
	.handler(({ context, data }) =>
		renomearAmbiente(
			obterBanco(),
			context.usuarioId,
			data.ambienteId,
			data.nome,
		),
	);

export const excluirAmbienteFn = createServerFn({ method: "POST" })
	.middleware([exigirUsuario])
	.validator(z.object({ ambienteId: z.uuid() }))
	.handler(({ context, data }) =>
		excluirAmbiente(
			obterBanco(),
			obterArmazenamento(),
			context.usuarioId,
			data.ambienteId,
		),
	);

export const iniciarEnvioFn = createServerFn({ method: "POST" })
	.middleware([exigirUsuario])
	.validator(z.object({ ambienteId: z.uuid(), largura: lado, altura: lado }))
	.handler(({ context, data }) =>
		iniciarEnvio(obterBanco(), obterArmazenamento(), context.usuarioId, data),
	);

export const confirmarEnvioFn = createServerFn({ method: "POST" })
	.middleware([exigirUsuario])
	.validator(z.object({ imagemId: z.uuid() }))
	.handler(({ context, data }) =>
		confirmarEnvio(
			obterBanco(),
			obterArmazenamento(),
			context.usuarioId,
			data.imagemId,
		),
	);

export const excluirFotoFn = createServerFn({ method: "POST" })
	.middleware([exigirUsuario])
	.validator(z.object({ imagemId: z.uuid() }))
	.handler(({ context, data }) =>
		excluirFoto(
			obterBanco(),
			obterArmazenamento(),
			context.usuarioId,
			data.imagemId,
		),
	);

export const consultaAmbientes = queryOptions({
	queryKey: ["ambientes"],
	queryFn: () => listarAmbientesFn(),
});

export const consultaAmbiente = (ambienteId: string) =>
	queryOptions({
		queryKey: ["ambientes", ambienteId],
		queryFn: () => obterAmbienteFn({ data: { ambienteId } }),
		refetchInterval: ({ state }) =>
			state.data?.fotos.some((foto) => foto.emAndamento)
				? INTERVALO_DE_CONSULTA
				: false,
	});
