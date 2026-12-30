import type { Banco } from "./ambientes.server";
import { devolver, mesAtual, reservar } from "./consumo.server";
import { ErroDaIA } from "./openai-chamada.server";
import type { Transcrever } from "./openai-voz.server";
import { anotarErro, registrar } from "./registro.server";

export type ResultadoDoDitado =
	| { ok: true; texto: string }
	| { ok: false; motivo: "limite" | "nada" | "indisponivel" | "falhou" };

// O áudio só passa por aqui: nem ele nem o texto são guardados ou registrados.
export async function ditar(
	banco: Banco,
	transcrever: Transcrever,
	usuarioId: string,
	audio: File,
	limite: number,
): Promise<ResultadoDoDitado> {
	const mes = mesAtual();
	if (!(await reservar(banco, usuarioId, mes, "ditados", 1, limite))) {
		registrar.aviso("ditado.limite_atingido", { limite, mes });
		return { ok: false, motivo: "limite" };
	}
	try {
		const texto = await transcrever(audio);
		return texto ? { ok: true, texto } : { ok: false, motivo: "nada" };
	} catch (erro) {
		anotarErro(erro);
		await devolver(banco, usuarioId, mes, "ditados", 1);
		const semServico =
			erro instanceof ErroDaIA && erro.motivo === "indisponivel";
		return { ok: false, motivo: semServico ? "indisponivel" : "falhou" };
	}
}
