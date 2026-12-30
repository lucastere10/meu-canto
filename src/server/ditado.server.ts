import type { Banco } from "./ambientes.server";
import { devolver, mesAtual, reservar } from "./consumo.server";
import { ErroDaIA } from "./openai-chamada.server";
import type { AcessoAoVivo, IADeVoz } from "./openai-voz.server";
import { anotarErro, registrar } from "./registro.server";

type Recusa = { ok: false; motivo: "limite" | "indisponivel" | "falhou" };

// Conta um ditado no mês e desfaz a conta se a OpenAI não atender.
async function contando<T>(
	banco: Banco,
	usuarioId: string,
	limite: number,
	executar: () => Promise<T>,
): Promise<{ ok: true; valor: T } | Recusa> {
	const mes = mesAtual();
	if (!(await reservar(banco, usuarioId, mes, "ditados", 1, limite))) {
		registrar.aviso("ditado.limite_atingido", { limite, mes });
		return { ok: false, motivo: "limite" };
	}
	try {
		return { ok: true, valor: await executar() };
	} catch (erro) {
		anotarErro(erro);
		await devolver(banco, usuarioId, mes, "ditados", 1);
		const semServico =
			erro instanceof ErroDaIA && erro.motivo === "indisponivel";
		return { ok: false, motivo: semServico ? "indisponivel" : "falhou" };
	}
}

// O texto aparece enquanto a pessoa fala. O som vai do celular direto para a
// OpenAI, sem passar por aqui.
export async function abrirDitado(
	banco: Banco,
	ia: IADeVoz,
	usuarioId: string,
	limite: number,
): Promise<{ ok: true; acesso: AcessoAoVivo } | Recusa> {
	const aberto = await contando(banco, usuarioId, limite, ia.abrirAoVivo);
	return aberto.ok ? { ok: true, acesso: aberto.valor } : aberto;
}

// Para quando a conexão ao vivo não funciona: transcreve a gravação inteira.
// Nem o áudio nem o texto são guardados ou registrados.
export async function ditar(
	banco: Banco,
	ia: IADeVoz,
	usuarioId: string,
	audio: File,
	limite: number,
): Promise<
	{ ok: true; texto: string } | Recusa | { ok: false; motivo: "nada" }
> {
	const lido = await contando(banco, usuarioId, limite, () =>
		ia.transcrever(audio),
	);
	if (!lido.ok) return lido;
	return lido.valor
		? { ok: true, texto: lido.valor }
		: { ok: false, motivo: "nada" };
}
