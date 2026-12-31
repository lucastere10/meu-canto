import { tracingChannel } from "node:diagnostics_channel";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { obterEnv } from "../env.server";
import { iniciarMedida, registrar } from "../registro.server";
import * as esquema from "./esquema.server";

const LENTA_EM_MS = 1000;

// O que o driver informa sobre cada consulta. Os parâmetros não vêm junto.
type Consulta = {
	query: string | null;
	queued: number;
	sent: number | null;
	complete: number | null;
};

// Em desenvolvimento, este arquivo roda de novo a cada recarga, no mesmo processo.
// Sem desfazer a medição anterior, cada aviso sairia uma vez por recarga.
const global = globalThis as { pararDeMedirConsultas?: () => void };

function medirConsultas() {
	global.pararDeMedirConsultas?.();
	const medidas = new WeakMap<object, ReturnType<typeof iniciarMedida>>();
	const ignorar = () => {};
	const canal = tracingChannel<unknown, Consulta>("postgres:query");
	const ouvinte: Parameters<typeof canal.subscribe>[0] = {
		start: (consulta) => {
			medidas.set(consulta, iniciarMedida("banco"));
		},
		asyncEnd: (consulta) => {
			const { query, queued, sent, complete } = consulta;
			const ms = (complete ?? performance.now()) - queued;
			const pedido = medidas.get(consulta)?.(ms);
			if (ms < LENTA_EM_MS) return;
			registrar.aviso("banco.lento", {
				pedido,
				ms: Math.round(ms),
				// Uma espera alta aqui costuma ser o Neon acordando.
				espera_conexao_ms: Math.round((sent ?? queued) - queued),
				consulta: query?.slice(0, 120),
			});
		},
		end: ignorar,
		asyncStart: ignorar,
		error: ignorar,
	};
	canal.subscribe(ouvinte);
	global.pararDeMedirConsultas = () => canal.unsubscribe(ouvinte);
}

function conectar() {
	medirConsultas();
	const cliente = postgres(obterEnv().DATABASE_URL, {
		max: 5,
		// Fecha conexões ociosas antes que o Neon suspenda o banco.
		idle_timeout: 20,
	});
	// O Drizzle não prepara as consultas, e cada uma faz duas viagens até o banco.
	// Preparadas, fazem uma só. O endereço com pool do Neon aceita.
	const executar = cliente.unsafe.bind(cliente) as (
		consulta: string,
		parametros?: unknown[],
		opcoes?: object,
	) => unknown;
	cliente.unsafe = ((
		consulta: string,
		parametros?: unknown[],
		opcoes?: object,
	) =>
		executar(consulta, parametros, {
			...opcoes,
			prepare: true,
		})) as typeof cliente.unsafe;

	return drizzle(cliente, { schema: esquema });
}

export type Banco = ReturnType<typeof conectar>;

let banco: Banco | undefined;

export function obterBanco(): Banco {
	banco ??= conectar();
	return banco;
}
