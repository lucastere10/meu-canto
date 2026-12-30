import { and, eq, sql } from "drizzle-orm";
import type { Banco } from "./ambientes.server";
import { consumoMensal } from "./db/esquema.server";

type Tipo = "imagens" | "mensagens" | "ditados";

const formatoDoMes = new Intl.DateTimeFormat("en-CA", {
	year: "numeric",
	month: "2-digit",
	timeZone: "America/Sao_Paulo",
});

export const mesAtual = () => formatoDoMes.format(new Date());

// Uma única instrução, para dois pedidos ao mesmo tempo não passarem do limite.
export async function reservar(
	banco: Banco,
	usuarioId: string,
	mes: string,
	tipo: Tipo,
	quantidade: number,
	limite: number,
) {
	if (quantidade > limite) return false;
	const coluna = consumoMensal[tipo];
	const reservadas = await banco
		.insert(consumoMensal)
		.values({ usuarioId, mes, [tipo]: quantidade })
		.onConflictDoUpdate({
			target: [consumoMensal.usuarioId, consumoMensal.mes],
			set: { [tipo]: sql`${coluna} + ${quantidade}` },
			setWhere: sql`${coluna} + ${quantidade} <= ${limite}`,
		})
		.returning({ total: coluna });
	return reservadas.length > 0;
}

export async function devolver(
	banco: Banco,
	usuarioId: string,
	mes: string,
	tipo: Tipo,
	quantidade: number,
) {
	await banco
		.update(consumoMensal)
		.set({ [tipo]: sql`greatest(${consumoMensal[tipo]} - ${quantidade}, 0)` })
		.where(
			and(eq(consumoMensal.usuarioId, usuarioId), eq(consumoMensal.mes, mes)),
		);
}
