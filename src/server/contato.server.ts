import type { Contato } from "./email.server";
import { anotarErro, registrar } from "./registro.server";

const POR_HORA = 20;
const HORA_MS = 60 * 60 * 1000;

export type ResultadoDoContato =
	| { ok: true }
	| { ok: false; motivo: "muitas" | "indisponivel" | "falhou" };

// O limite vale para todos juntos: protege a sua caixa de entrada e a cota do
// Resend, sem consultar o banco nem guardar o endereço de quem visita.
export function criarReceptorDeContato(
	enviar: ((contato: Contato) => Promise<void>) | null,
	agora: () => number = Date.now,
) {
	let envios: number[] = [];

	return async function receber({
		site,
		...contato
	}: Contato & { site: string }): Promise<ResultadoDoContato> {
		// Campo invisível na página: só um robô o preenche. A resposta é a de
		// sempre, para ele não tentar de outro jeito.
		if (site) {
			registrar.aviso("contato.robo");
			return { ok: true };
		}
		if (!enviar) {
			registrar.erro("contato.sem_configuracao", {
				campos: "EMAIL_DE_CONTATO",
			});
			return { ok: false, motivo: "indisponivel" };
		}
		envios = envios.filter((quando) => agora() - quando < HORA_MS);
		if (envios.length >= POR_HORA) {
			registrar.aviso("contato.limite_atingido", { limite: POR_HORA });
			return { ok: false, motivo: "muitas" };
		}
		envios.push(agora());
		try {
			await enviar(contato);
			return { ok: true };
		} catch (erro) {
			anotarErro(erro);
			return { ok: false, motivo: "falhou" };
		}
	};
}
