import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { type FormEvent, useId, useState } from "react";
import { juntarFala } from "../lib/ditado";
import { consultaEstilos } from "../lib/estilos";
import { prontosSemRepetir } from "../lib/estilos-prontos";
import { pedirGeracaoFn, TAMANHO_DO_PEDIDO } from "../lib/geracoes";
import { MENSAGEM_DE_RECUSA } from "../lib/texto";
import { Botao, estiloOpcao } from "./botao";
import { CampoDeTexto } from "./campo-de-texto";
import { useDitado } from "./ditado";

export function PedirMudanca({
	baseId,
	rotulo,
	acao,
	aoPedir,
}: {
	baseId: string;
	rotulo: string;
	acao: string;
	aoPedir: (fotoId: string) => unknown;
}) {
	const id = useId();
	const queryClient = useQueryClient();
	const pedir = useServerFn(pedirGeracaoFn);
	const { data: seus } = useSuspenseQuery(consultaEstilos);
	const estilos = [...seus, ...prontosSemRepetir(seus)];
	const [estiloId, setEstiloId] = useState<string>();
	const escolhido = estilos.find(({ id }) => id === estiloId);
	const [texto, setTexto] = useState("");
	const [ocupado, setOcupado] = useState(false);
	const [erro, setErro] = useState("");
	const ditado = useDitado((fala) =>
		setTexto((atual) => juntarFala(atual, fala, TAMANHO_DO_PEDIDO)),
	);

	async function enviar(evento: FormEvent) {
		evento.preventDefault();
		if (ocupado) return;
		if (!texto.trim() && !estiloId) {
			setErro("Diga o que você quer mudar ou escolha um estilo.");
			return;
		}
		setOcupado(true);
		setErro("");
		try {
			const resultado = await pedir({
				data: { baseId, pedido: texto, estiloId },
			});
			if (!resultado.ok) {
				setErro(MENSAGEM_DE_RECUSA[resultado.motivo]);
				return;
			}
			await queryClient.invalidateQueries({ queryKey: ["fotos"] });
			void queryClient.invalidateQueries({ queryKey: ["ambientes"] });
			setTexto("");
			setEstiloId(undefined);
			await aoPedir(resultado.fotoId);
		} catch {
			setErro("O pedido não foi enviado. Confira a internet e tente de novo.");
		} finally {
			setOcupado(false);
		}
	}

	return (
		<form onSubmit={enviar} noValidate className="flex flex-col gap-3.5">
			<label htmlFor={id} className="text-xl">
				{rotulo}
			</label>
			<CampoDeTexto
				id={id}
				valor={texto}
				aoMudar={setTexto}
				maxLength={TAMANHO_DO_PEDIDO}
				ditado={ditado}
				rows={3}
				aria-invalid={Boolean(erro)}
				aria-describedby={`${id}-erro`}
				className="max-h-72 min-h-28!"
			/>
			<fieldset className="mt-1 flex flex-wrap gap-2.5">
				<legend className="mb-2.5 text-linha-suave">
					Escolha um estilo, se quiser
				</legend>
				{estilos.map(({ id: opcaoId, nome }) => (
					<button
						key={opcaoId}
						type="button"
						aria-pressed={estiloId === opcaoId}
						onClick={() =>
							setEstiloId((atual) => (atual === opcaoId ? undefined : opcaoId))
						}
						className={estiloOpcao}
					>
						{nome}
					</button>
				))}
			</fieldset>
			<output className="text-linha-suave empty:hidden">
				{escolhido?.descricao}
			</output>
			<p id={`${id}-erro`} role="alert" className="text-aviso empty:hidden">
				{erro}
			</p>
			{/* Enquanto ela fala, a ação da tela é terminar o ditado. */}
			{!ditado.ativo && (
				<Botao type="submit" disabled={ocupado} className="sm:self-start">
					{ocupado ? "Enviando o pedido..." : acao}
				</Botao>
			)}
		</form>
	);
}
