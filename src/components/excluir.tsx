import { useState } from "react";
import { Botao } from "./botao";

// Fora do componente para o foco não voltar a cada atualização da tela.
const focar = (elemento: HTMLElement | null) => elemento?.focus();

// Pede confirmação no próprio lugar, sem abrir outra janela.
export function Excluir({
	rotulo,
	pergunta,
	aoConfirmar,
}: {
	rotulo: string;
	pergunta: string;
	aoConfirmar: () => Promise<unknown>;
}) {
	const [etapa, setEtapa] = useState<"fechado" | "confirmar" | "excluindo">(
		"fechado",
	);
	const [falhou, setFalhou] = useState(false);
	const [desistiu, setDesistiu] = useState(false);

	if (etapa === "fechado") {
		return (
			<Botao
				ref={desistiu ? focar : undefined}
				estilo="excluir"
				onClick={() => setEtapa("confirmar")}
			>
				{rotulo}
			</Botao>
		);
	}

	async function confirmar() {
		setEtapa("excluindo");
		setFalhou(false);
		try {
			await aoConfirmar();
		} catch {
			setFalhou(true);
			setEtapa("confirmar");
		}
	}

	return (
		<div className="flex flex-col gap-4">
			<p ref={focar} tabIndex={-1} className="text-xl outline-none">
				{pergunta}
			</p>
			<div className="flex flex-col gap-3 sm:flex-row">
				<Botao
					estilo="secundario"
					disabled={etapa === "excluindo"}
					onClick={() => {
						setDesistiu(true);
						setEtapa("fechado");
					}}
				>
					Manter
				</Botao>
				<Botao
					estilo="excluir"
					disabled={etapa === "excluindo"}
					onClick={confirmar}
				>
					{etapa === "excluindo" ? "Excluindo..." : rotulo}
				</Botao>
			</div>
			{falhou && (
				<p role="alert" className="text-aviso">
					Não foi possível excluir. Confira a internet e tente de novo.
				</p>
			)}
		</div>
	);
}
