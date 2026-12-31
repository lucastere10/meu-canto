import { afterAll, beforeEach, expect, test } from "bun:test";
import { CAMINHO_DA_TAREFA, criarFila } from "./fila.server";

const recebidas: { caminho: string; autorizacao: string; corpo: Tarefa }[] = [];
let status = 200;

type Tarefa = {
	task: {
		dispatchDeadline: string;
		httpRequest: { url: string; headers: Record<string, string>; body: string };
	};
};

const google = Bun.serve({
	port: 0,
	async fetch(pedido) {
		recebidas.push({
			caminho: new URL(pedido.url).pathname,
			autorizacao: pedido.headers.get("authorization") ?? "",
			corpo: await pedido.json(),
		});
		return Response.json({}, { status });
	},
});
afterAll(() => google.stop(true));
beforeEach(() => {
	recebidas.length = 0;
	status = 200;
});

const FILA = "projects/p/locations/us-central1/queues/meucanto-geracoes";
const ID = "0b6f7a52-4c1e-4c39-9d3e-0c8a4f0f3f11";
const criar = (segredo = "segredo") =>
	criarFila({
		fila: FILA,
		urlDoApp: "https://meucanto.example.com",
		segredo,
		api: `http://localhost:${google.port}/v2`,
		obterToken: async () => "token",
	});

test("a tarefa chama o próprio app com uma assinatura que ele reconhece", async () => {
	const fila = criar();
	await fila.enfileirar(ID);
	const [{ caminho, autorizacao, corpo }] = recebidas;
	expect(caminho).toBe(`/v2/${FILA}/tasks`);
	expect(autorizacao).toBe("Bearer token");

	const { url, headers, body } = corpo.task.httpRequest;
	expect(url).toBe(`https://meucanto.example.com${CAMINHO_DA_TAREFA}`);
	expect(JSON.parse(atob(body))).toEqual({ geracaoId: ID });
	expect(fila.conferir(ID, headers["x-assinatura"])).toBe(true);
});

test("recusa quem não tem a assinatura certa para aquela geração", async () => {
	await criar().enfileirar(ID);
	const assinatura =
		recebidas[0].corpo.task.httpRequest.headers["x-assinatura"];
	const outra = ID.replace("0b6f", "0b70");
	expect(criar().conferir(outra, assinatura)).toBe(false);
	expect(criar("outro segredo").conferir(ID, assinatura)).toBe(false);
	expect(criar().conferir(ID, null)).toBe(false);
	expect(criar().conferir(ID, "")).toBe(false);
});

test("avisa quando o Google recusa a tarefa", async () => {
	status = 403;
	await expect(criar().enfileirar(ID)).rejects.toThrow("Cloud Tasks 403");
});
