import { z } from "zod";
import { EVENTOS } from "../lib/telemetria";
import { custoAoVivo } from "./openai-voz.server";
import { type Registrador, registrar } from "./registro.server";

const TAMANHO_MAXIMO = 32 * 1024;
const RELATOS_POR_MINUTO = 120;

const texto = (tamanho: number) => z.string().max(tamanho).optional();
const numero = z.number().min(0).max(10_000_000).optional();

const esquema = z
	.array(
		z.object({
			evento: z.enum(EVENTOS),
			quando: z.iso.datetime(),
			pagina: z.string().max(200),
			online: z.boolean(),
			alvo: texto(200),
			etapa: texto(40),
			mensagem: texto(300),
			ms: numero,
			kb: numero,
		}),
	)
	.min(1)
	.max(30);

// A rota aceita quem ainda não entrou, porque o login também pode falhar.
// O limite evita que alguém de fora encha os registros.
export function criarReceptorDeRelatos(
	saida: Registrador = registrar,
	agora: () => number = Date.now,
) {
	let janela = 0;
	let recebidos = 0;

	return async function receber(request: Request) {
		const corpo = await request.text();
		if (corpo.length > TAMANHO_MAXIMO) return 413;

		let relatos: z.output<typeof esquema>;
		try {
			relatos = esquema.parse(JSON.parse(corpo));
		} catch {
			return 400;
		}

		const minuto = Math.floor(agora() / 60_000);
		if (minuto !== janela) {
			janela = minuto;
			recebidos = 0;
		}
		recebidos += relatos.length;
		if (recebidos > RELATOS_POR_MINUTO) return 429;

		for (const { evento, quando, online, ...detalhes } of relatos) {
			const atraso = Math.round((agora() - Date.parse(quando)) / 1000);
			const campos = {
				...detalhes,
				sem_internet: online ? undefined : true,
				sessao: request.headers.get("x-sessao")?.slice(0, 16),
				// Aparece quando o relato esperou a internet voltar.
				atraso_s: atraso > 5 ? atraso : undefined,
				// Ao vivo, o som não passa pelo servidor. Só o celular sabe quanto durou.
				custo_usd:
					evento === "ditado.concluido" && detalhes.etapa === "ao_vivo"
						? custoAoVivo(detalhes.ms ?? 0)
						: undefined,
			};
			if (evento.endsWith(".concluido"))
				saida.info(`celular ${evento}`, campos);
			else saida.aviso(`celular ${evento}`, campos);
		}
		return 204;
	};
}

export const receberRelatos = criarReceptorDeRelatos();
