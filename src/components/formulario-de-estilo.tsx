import { type FormEvent, useState } from "react";
import { juntarFala } from "../lib/ditado";
import {
	TAMANHO_DA_DESCRICAO,
	TAMANHO_DO_NOME_DO_ESTILO,
} from "../lib/estilos";
import { Botao, estiloCampo } from "./botao";
import { CampoDeTexto } from "./campo-de-texto";
import { useDitado } from "./ditado";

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
	const ditado = useDitado((fala) =>
		setDescricao((atual) => juntarFala(atual, fala, TAMANHO_DA_DESCRICAO)),
	);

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
			<CampoDeTexto
				id="descricao"
				valor={descricao}
				aoMudar={setDescricao}
				maxLength={TAMANHO_DA_DESCRICAO}
				ditado={ditado}
				rows={4}
				className="max-h-80 min-h-36!"
			/>
			<p role="alert" className="text-aviso empty:hidden">
				{erro}
			</p>
			{/* Enquanto ela fala, a ação da tela é terminar o ditado. */}
			{!ditado.ativo && (
				<Botao type="submit" disabled={ocupado} className="mt-2 sm:self-start">
					{ocupado ? "Salvando..." : acao}
				</Botao>
			)}
		</form>
	);
}
