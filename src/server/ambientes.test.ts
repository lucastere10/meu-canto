import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import {
	confirmarEnvio,
	criarAmbiente,
	excluirAmbiente,
	excluirFoto,
	iniciarEnvio,
	listarAmbientes,
	obterAmbiente,
	renomearAmbiente,
} from "./ambientes.server";
import { criarArmazenamento } from "./armazenamento.server";
import * as esquema from "./db/esquema.server";
import { criarS3Falso } from "./s3-falso";

const banco = drizzle(new PGlite(), { schema: esquema });
await migrate(banco, { migrationsFolder: "drizzle" });
const s3 = criarS3Falso();
const armazenamento = criarArmazenamento(s3.config);
afterAll(s3.encerrar);

const MAE = "mae";
const OUTRO = "outro";
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const TAMANHO = { largura: 2048, altura: 1536 };

beforeEach(async () => {
	s3.objetos.clear();
	await banco.delete(esquema.user);
	await banco.insert(esquema.user).values([
		{ id: MAE, name: "", email: "mae@example.com" },
		{ id: OUTRO, name: "", email: "outro@example.com" },
	]);
});

async function enviar(
	ambienteId: string,
	conteudo: Uint8Array<ArrayBuffer> = JPEG,
) {
	const envio = await iniciarEnvio(banco, armazenamento, MAE, {
		ambienteId,
		...TAMANHO,
	});
	if (!envio) throw new Error("envio recusado");
	for (const url of Object.values(envio.urls)) {
		await fetch(url, { method: "PUT", body: conteudo });
	}
	return envio.imagemId;
}

describe("ambientes", () => {
	test("cria com padrões diferentes, renomeia e lista na ordem", async () => {
		const sala = await criarAmbiente(banco, MAE, "Sala");
		await criarAmbiente(banco, MAE, "Quarto");
		expect(await renomearAmbiente(banco, MAE, sala.id, "Sala de estar")).toBe(
			true,
		);

		const lista = await listarAmbientes(banco, MAE);
		expect(lista.map((a) => a.nome)).toEqual(["Sala de estar", "Quarto"]);
		expect(new Set(lista.map((a) => a.padrao)).size).toBe(2);
		expect(lista[0]).toMatchObject({ totalDeFotos: 0, capaId: null });
	});

	test("ninguém vê nem altera o ambiente de outra pessoa", async () => {
		const { id } = await criarAmbiente(banco, MAE, "Sala");
		const imagemId = await enviar(id);
		await confirmarEnvio(banco, armazenamento, MAE, imagemId);

		expect(await listarAmbientes(banco, OUTRO)).toEqual([]);
		expect(await obterAmbiente(banco, OUTRO, id)).toBeNull();
		expect(await renomearAmbiente(banco, OUTRO, id, "Invadido")).toBe(false);
		expect(await excluirAmbiente(banco, armazenamento, OUTRO, id)).toBe(false);
		expect(await excluirFoto(banco, armazenamento, OUTRO, imagemId)).toBe(
			false,
		);
		expect(
			await iniciarEnvio(banco, armazenamento, OUTRO, {
				ambienteId: id,
				...TAMANHO,
			}),
		).toBeNull();
		expect(await armazenamento.abrir(OUTRO, imagemId, "original")).toBeNull();
		expect((await obterAmbiente(banco, MAE, id))?.fotos).toHaveLength(1);
	});

	test("excluir o ambiente apaga também os arquivos", async () => {
		const { id } = await criarAmbiente(banco, MAE, "Sala");
		await confirmarEnvio(banco, armazenamento, MAE, await enviar(id));
		await enviar(id);
		expect(s3.objetos.size).toBe(4);

		expect(await excluirAmbiente(banco, armazenamento, MAE, id)).toBe(true);
		expect(s3.objetos.size).toBe(0);
		expect(await banco.select().from(esquema.imagens)).toHaveLength(0);
	});
});

describe("fotos", () => {
	test("a foto só aparece depois de confirmada, e a mais nova vira capa", async () => {
		const { id } = await criarAmbiente(banco, MAE, "Sala");
		const primeira = await enviar(id);
		expect((await obterAmbiente(banco, MAE, id))?.fotos).toHaveLength(0);
		expect(await confirmarEnvio(banco, armazenamento, MAE, primeira)).toBe(
			true,
		);
		const segunda = await enviar(id);
		await confirmarEnvio(banco, armazenamento, MAE, segunda);

		const [ambiente] = await listarAmbientes(banco, MAE);
		expect(ambiente).toMatchObject({ totalDeFotos: 2, capaId: segunda });
	});

	test("arquivo que não é JPEG é recusado e apagado", async () => {
		const { id } = await criarAmbiente(banco, MAE, "Sala");
		const imagemId = await enviar(id, new TextEncoder().encode("<html>"));
		expect(await confirmarEnvio(banco, armazenamento, MAE, imagemId)).toBe(
			false,
		);
		expect(s3.objetos.size).toBe(0);
		expect(await banco.select().from(esquema.imagens)).toHaveLength(0);
	});

	test("envio abandonado some depois de um dia", async () => {
		const { id } = await criarAmbiente(banco, MAE, "Sala");
		const antiga = await enviar(id);
		await banco
			.update(esquema.imagens)
			.set({ criadoEm: new Date(Date.now() - 25 * 60 * 60 * 1000) })
			.where(eq(esquema.imagens.id, antiga));

		const nova = await enviar(id);
		const restantes = await banco.select().from(esquema.imagens);
		expect(restantes.map((imagem) => imagem.id)).toEqual([nova]);
		expect(s3.objetos.size).toBe(2);
	});

	test("excluir uma foto apaga as duas versões", async () => {
		const { id } = await criarAmbiente(banco, MAE, "Sala");
		const imagemId = await enviar(id);
		await confirmarEnvio(banco, armazenamento, MAE, imagemId);
		expect(await excluirFoto(banco, armazenamento, MAE, imagemId)).toBe(true);
		expect(s3.objetos.size).toBe(0);
	});
});
