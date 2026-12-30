import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { FormularioDeEstilo } from "../../../components/formulario-de-estilo";
import { FaixaEmTrabalho } from "../../../components/tecido";
import { Tela, Voltar } from "../../../components/tela";
import { criarEstiloFn, descreverEstiloFn } from "../../../lib/estilos";
import { enderecoDaFoto } from "../../../lib/texto";

export const Route = createFileRoute("/app/estilos/novo")({
	validateSearch: z.object({ versao: z.uuid().optional().catch(undefined) }),
	head: () => ({ meta: [{ title: "Novo estilo | Meu Canto" }] }),
	component: NovoEstilo,
});

function NovoEstilo() {
	const { versao } = Route.useSearch();
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const criar = useServerFn(criarEstiloFn);
	const descrever = useServerFn(descreverEstiloFn);
	const pedida = useRef<string>(undefined);
	const [sugestao, setSugestao] = useState<{
		nome: string;
		descricao: string;
	} | null>();
	const olhando = versao !== undefined && sugestao === undefined;

	useEffect(() => {
		// Uma vez por versão: cada olhada na imagem conta no limite do mês.
		if (!versao || pedida.current === versao) return;
		pedida.current = versao;
		descrever({ data: { versaoId: versao } })
			.then(setSugestao)
			.catch(() => setSugestao(null));
	}, [versao, descrever]);

	return (
		<Tela estreita topo={<Voltar to="/app/estilos">Seus estilos</Voltar>}>
			<h1 className="mt-3 mb-4 text-[2.125rem]">Novo estilo</h1>
			{versao && (
				<div className="mb-6 overflow-hidden rounded-canto bg-feltro">
					<img
						src={enderecoDaFoto(versao, "miniatura")}
						alt="Versão de onde vem o estilo"
						className="aspect-[19/10] w-full bg-tinta/40 object-cover"
					/>
					{olhando && (
						<FaixaEmTrabalho padrao={0} rotulo="Descrevendo o estilo" />
					)}
					<output className="block px-3.5 py-3">
						{olhando
							? "Olhando a imagem para descrever o estilo..."
							: sugestao
								? "Mude o que quiser antes de salvar."
								: "Não deu para descrever sozinho. Conte você como ele é."}
					</output>
				</div>
			)}
			{!olhando && (
				<FormularioDeEstilo
					inicial={sugestao ?? undefined}
					acao="Salvar estilo"
					aoEnviar={async (dados) => {
						await criar({ data: dados });
						await queryClient.invalidateQueries({ queryKey: ["estilos"] });
						await navigate({ to: "/app/estilos", replace: true });
					}}
				/>
			)}
		</Tela>
	);
}
