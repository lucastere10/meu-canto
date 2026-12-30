import { type FormEvent, useState } from "react";
import {
	TAMANHO_DA_DESCRICAO,
	TAMANHO_DO_NOME_DO_ESTILO,
} from "../lib/estilos";
import { Botao, estiloCampo } from "./botao";

type Dados = { nome: string; descricao: string };

export function FormularioDeEstilo({
	inicial,
	acao,
	aoEnviar,
}: {
	inicial?: Dados;
	acao: string;
	aoEnviar: (dados: Dados) => Promise<unknown>;
}) {
	const [nome, setNome] = useState(inicial?.nome ?? "");
	const [descricao, setDescricao] = useState(inicial?.descricao ?? "");
	const [ocupado, setOcupado] = useState(false);
	const [erro, setErro] = useState("");

	async function enviar(evento: FormEvent) {
		evento.preventDefault();
		if (ocupado) return;
		if (!nome.trim() || !descricao.trim()) {
			setErro("Preencha o nome e como é o estilo.");
			return;
		}
		setOcupado(true);
		setErro("");
		try {
			await aoEnviar({ nome: nome.trim(), descricao: descricao.trim() });
		} catch {
			setErro("Não foi possível salvar. Confira a internet e tente de novo.");
		} finally {
			setOcupado(false);
		}
	}

	return (
		<form onSubmit={enviar} noValidate className="flex flex-col gap-3.5">
			<label htmlFor="nome" className="text-xl">
				Nome do estilo
			</label>
			<input
				id="nome"
				value={nome}
				onChange={(evento) => setNome(evento.target.value)}
				maxLength={TAMANHO_DO_NOME_DO_ESTILO}
				autoComplete="off"
				autoCapitalize="sentences"
				className={estiloCampo}
			/>
			<label htmlFor="descricao" className="mt-2 text-xl">
				Como ele é? Cores, materiais, luz...
			</label>
			<textarea
				id="descricao"
				value={descricao}
				onChange={(evento) => setDescricao(evento.target.value)}
				maxLength={TAMANHO_DA_DESCRICAO}
				rows={4}
				autoCapitalize="sentences"
				className={`${estiloCampo} field-sizing-content max-h-80 min-h-36! resize-none py-3.5 leading-normal`}
			/>
			<p role="alert" className="text-aviso empty:hidden">
				{erro}
			</p>
			<Botao type="submit" disabled={ocupado} className="mt-2 sm:self-start">
				{ocupado ? "Salvando..." : acao}
			</Botao>
		</form>
	);
}
