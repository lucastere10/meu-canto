import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { obterEnv } from "../env.server";
import * as esquema from "./esquema.server";

function conectar() {
	const cliente = postgres(obterEnv().DATABASE_URL, {
		max: 5,
		// Fecha conexões ociosas antes que o Neon suspenda o banco.
		idle_timeout: 20,
		// O endereço com pool do Neon não mantém consultas preparadas entre conexões.
		prepare: false,
	});
	return drizzle(cliente, { schema: esquema });
}

export type Banco = ReturnType<typeof conectar>;

let banco: Banco | undefined;

export function obterBanco(): Banco {
	banco ??= conectar();
	return banco;
}
