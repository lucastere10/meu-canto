import { type FormEvent, type ReactNode, useState } from "react";
import { TAMANHO_DO_NOME } from "../lib/ambientes";
import { Botao, estiloCampo } from "./botao";

export function FormularioDeNome({
	rotulo,
	inicial = "",
	acao,
	aoEnviar,
	sugestoes,
}: {
	rotulo: string;
	inicial?: string;
	acao: { parado: string; ocupado: string };
	aoEnviar: (nome: string) => Promise<unknown>;
	sugestoes?: (escolher: (nome: string) => void, atual: string) => ReactNode;
}) {
	const [nome, setNome] = useState(inicial);
	const [ocupado, setOcupado] = useState(false);
	const [erro, setErro] = useState("");

	async function enviar(evento: FormEvent) {
		evento.preventDefault();
		if (ocupado) return;
		if (!nome.trim()) {
			setErro("Escreva um nome para o ambiente.");
			return;
		}
		setOcupado(true);
		setErro("");
		try {
			await aoEnviar(nome.trim());
		} catch {
			setErro("Não foi possível salvar. Confira a internet e tente de novo.");
		} finally {
			setOcupado(false);
		}
	}

	return (
		<form onSubmit={enviar} noValidate className="flex flex-col gap-4">
			<label htmlFor="nome" className="text-xl">
				{rotulo}
			</label>
			<input
				id="nome"
				value={nome}
				onChange={(evento) => setNome(evento.target.value)}
				maxLength={TAMANHO_DO_NOME}
				autoComplete="off"
				autoCapitalize="sentences"
				enterKeyHint="done"
				aria-invalid={Boolean(erro)}
				aria-describedby="nome-erro"
				className={estiloCampo}
			/>
			<p id="nome-erro" role="alert" className="text-aviso empty:hidden">
				{erro}
			</p>
			{sugestoes?.(setNome, nome)}
			<Botao type="submit" disabled={ocupado} className="mt-2">
				{ocupado ? acao.ocupado : acao.parado}
			</Botao>
		</form>
	);
}
