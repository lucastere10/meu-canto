import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import {
	type consultaFoto,
	emAndamento,
	repetirGeracaoFn,
} from "../lib/geracoes";
import {
	enderecoDaFoto,
	MENSAGEM_DE_ERRO,
	MENSAGEM_DE_RECUSA,
} from "../lib/texto";
import { Botao } from "./botao";
import { IconeCoracao } from "./icones";
import { FaixaEmTrabalho } from "./tecido";

type Foto = Awaited<
	ReturnType<NonNullable<ReturnType<typeof consultaFoto>["queryFn"]>>
>;

export function PedidoDeFoto({
	foto,
	geracao,
}: {
	foto: Pick<Foto, "id" | "largura" | "altura" | "ambiente">;
	geracao: Foto["geracoes"][number];
}) {
	return (
		<article className="overflow-hidden rounded-canto bg-feltro">
			<div className="px-3.5 py-3">
				<p className="text-xl break-words">
					{geracao.ehAjuste && "Ajuste: "}
					{geracao.pedido}
				</p>
				{geracao.estilo && !geracao.pedido.includes(geracao.estilo) && (
					<p className="text-[1.0625rem] text-linha-suave">
						Com o estilo {geracao.estilo}
					</p>
				)}
			</div>

			{emAndamento(geracao.status) && (
				<>
					<FaixaEmTrabalho
						padrao={foto.ambiente.padrao}
						rotulo="Criando as opções"
					/>
					<p className="px-3.5 py-3">
						Criando as opções. Costuma levar menos de um minuto. Pode sair
						daqui: elas ficam guardadas.
					</p>
				</>
			)}

			{geracao.status === "erro" && (
				<TentarDeNovo geracaoId={geracao.id} erro={geracao.erro ?? "falhou"} />
			)}

			{geracao.versoes.length > 0 && (
				<ul className="grid grid-cols-2 gap-1">
					{geracao.versoes.map((versao, posicao) => (
						<li key={versao.id} className="only:col-span-2">
							<Link
								to="/app/ambientes/$ambienteId/versoes/$versaoId"
								params={{ ambienteId: foto.ambiente.id, versaoId: versao.id }}
								className="relative block transition-opacity duration-150 hover:opacity-90 focus-visible:-outline-offset-3"
							>
								<img
									src={enderecoDaFoto(versao.id, "miniatura")}
									alt={`Opção ${posicao + 1}${versao.favorita ? ", favorita" : ""}`}
									width={versao.largura}
									height={versao.altura}
									loading="lazy"
									className="h-auto w-full bg-tinta/40"
								/>
								{versao.favorita && (
									<span className="absolute top-2 right-2 rounded-canto bg-tinta/85 p-1.5 text-linha">
										<IconeCoracao cheio />
									</span>
								)}
							</Link>
						</li>
					))}
				</ul>
			)}
		</article>
	);
}

function TentarDeNovo({
	geracaoId,
	erro,
}: {
	geracaoId: string;
	erro: keyof typeof MENSAGEM_DE_ERRO;
}) {
	const queryClient = useQueryClient();
	const repetir = useServerFn(repetirGeracaoFn);
	const [ocupado, setOcupado] = useState(false);
	const [recusa, setRecusa] = useState("");

	async function tentar() {
		setOcupado(true);
		setRecusa("");
		try {
			const resultado = await repetir({ data: { geracaoId } });
			if (!resultado.ok) setRecusa(MENSAGEM_DE_RECUSA[resultado.motivo]);
			else await queryClient.invalidateQueries({ queryKey: ["fotos"] });
		} catch {
			setRecusa("Não deu certo. Confira a internet e tente de novo.");
		} finally {
			setOcupado(false);
		}
	}

	return (
		<div role="alert" className="flex flex-col items-start gap-3 px-3.5 pb-3.5">
			<p className="text-aviso">{recusa || MENSAGEM_DE_ERRO[erro]}</p>
			{/* Repetir o mesmo texto recusado daria o mesmo resultado. */}
			{erro !== "recusado" && (
				<Botao estilo="secundario" disabled={ocupado} onClick={tentar}>
					{ocupado ? "Um instante..." : "Tentar de novo"}
				</Botao>
			)}
		</div>
	);
}
