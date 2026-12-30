import { z } from "zod";

const inteiro = (padrao: number, maximo: number) =>
	z
		.string()
		.optional()
		.transform((valor) => (valor?.trim() ? Number(valor) : padrao))
		.pipe(z.number().int().min(1).max(maximo));

const esquema = z.object({
	OPCOES_POR_PEDIDO: inteiro(1, 4),
	LIMITE_MENSAL_DE_IMAGENS: inteiro(300, 100_000),
	LIMITE_MENSAL_DE_MENSAGENS: inteiro(500, 100_000),
	LIMITE_MENSAL_DE_DITADOS: inteiro(500, 100_000),
});

export function lerLimites(origem: Record<string, string | undefined>) {
	const limites = esquema.parse(origem);
	return {
		opcoes: limites.OPCOES_POR_PEDIDO,
		mensal: limites.LIMITE_MENSAL_DE_IMAGENS,
		mensagens: limites.LIMITE_MENSAL_DE_MENSAGENS,
		ditados: limites.LIMITE_MENSAL_DE_DITADOS,
	};
}
