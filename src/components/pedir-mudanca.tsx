import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { type FormEvent, useId, useState } from "react";
import { consultaEstilos } from "../lib/estilos";
import { pedirGeracaoFn, TAMANHO_DO_PEDIDO } from "../lib/geracoes";
import { MENSAGEM_DE_RECUSA } from "../lib/texto";
import { Botao, estiloCampo, estiloOpcao } from "./botao";

const SUGESTOES = [
	"Mais aconchegante",
	"Mais claro",
	"Com mais plantas",
	"Com outras cores",
];

export function PedirMudanca({
	baseId,
	rotulo,
	acao,
	comSugestoes = false,
	aoPedir,
}: {
	baseId: string;
	rotulo: string;
	acao: string;
	comSugestoes?: boolean;
	aoPedir: (fotoId: string) => unknown;
}) {
	const id = useId();
	const queryClient = useQueryClient();
	const pedir = useServerFn(pedirGeracaoFn);
	const { data: estilos } = useSuspenseQuery(consultaEstilos);
	const [estiloId, setEstiloId] = useState<string>();
	const [texto, setTexto] = useState("");
	const [ocupado, setOcupado] = useState(false);
	const [erro, setErro] = useState("");

	async function enviar(evento: FormEvent) {
		evento.preventDefault();
		if (ocupado) return;
		if (!texto.trim() && !estiloId) {
			setErro(
				estilos.length > 0
					? "Escreva o que você quer mudar ou escolha um estilo."
					: "Escreva o que você quer mudar.",
			);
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
			<textarea
				id={id}
				value={texto}
				onChange={(evento) => setTexto(evento.target.value)}
				maxLength={TAMANHO_DO_PEDIDO}
				rows={3}
				autoCapitalize="sentences"
				aria-invalid={Boolean(erro)}
				aria-describedby={`${id}-erro`}
				className={`${estiloCampo} field-sizing-content max-h-72 min-h-28! resize-none py-3.5 leading-normal`}
			/>
			{estilos.length > 0 && (
				<fieldset className="flex flex-wrap gap-2.5">
					<legend className="mb-2.5 text-linha-suave">
						Seus estilos, se quiser usar um
					</legend>
					{estilos.map((estilo) => (
						<button
							key={estilo.id}
							type="button"
							aria-pressed={estiloId === estilo.id}
							onClick={() =>
								setEstiloId((atual) =>
									atual === estilo.id ? undefined : estilo.id,
								)
							}
							className={estiloOpcao}
						>
							{estilo.nome}
						</button>
					))}
				</fieldset>
			)}
			{comSugestoes && estilos.length === 0 && (
				<fieldset className="flex flex-wrap gap-2.5">
					<legend className="sr-only">Ideias para começar</legend>
					{SUGESTOES.map((sugestao) => (
						<button
							key={sugestao}
							type="button"
							onClick={() =>
								setTexto((atual) =>
									atual.trim() ? `${atual.trim()}. ${sugestao}` : sugestao,
								)
							}
							className={estiloOpcao}
						>
							{sugestao}
						</button>
					))}
				</fieldset>
			)}
			<p id={`${id}-erro`} role="alert" className="text-aviso empty:hidden">
				{erro}
			</p>
			<Botao type="submit" disabled={ocupado} className="sm:self-start">
				{ocupado ? "Enviando o pedido..." : acao}
			</Botao>
		</form>
	);
}
