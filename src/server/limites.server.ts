import { z } from "zod";

const inteiro = (padrao: number, maximo: number) =>
	z
		.string()
		.optional()
		.transform((valor) => (valor?.trim() ? Number(valor) : padrao))
		.pipe(z.number().int().min(1).max(maximo));

const esquema = z.object({
	OPCOES_POR_PEDIDO: inteiro(2, 4),
	LIMITE_MENSAL_DE_IMAGENS: inteiro(300, 100_000),
});

export function lerLimites(origem: Record<string, string | undefined>) {
	const { OPCOES_POR_PEDIDO, LIMITE_MENSAL_DE_IMAGENS } = esquema.parse(origem);
	return { opcoes: OPCOES_POR_PEDIDO, mensal: LIMITE_MENSAL_DE_IMAGENS };
}
