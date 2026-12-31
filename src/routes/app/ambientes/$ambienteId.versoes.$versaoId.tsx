import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { AcoesDaVersao } from "../../../components/acoes-da-versao";
import { AntesEDepois } from "../../../components/antes-e-depois";
import { Excluir } from "../../../components/excluir";
import { PedirMudanca } from "../../../components/pedir-mudanca";
import { Tela, Voltar } from "../../../components/tela";
import { excluirFotoFn } from "../../../lib/ambientes";
import { consultaEstilos } from "../../../lib/estilos";
import { consultaVersao } from "../../../lib/geracoes";

export const Route = createFileRoute(
	"/app/ambientes/$ambienteId/versoes/$versaoId",
)({
	loader: ({ context, params }) =>
		Promise.all([
			context.queryClient.fetchQuery(consultaVersao(params.versaoId)),
			context.queryClient.fetchQuery(consultaEstilos),
		]),
	head: () => ({ meta: [{ title: "Antes e depois | Meu Canto" }] }),
	component: PaginaDaVersao,
});

function PaginaDaVersao() {
	const { versaoId } = Route.useParams();
	const { data: versao } = useSuspenseQuery(consultaVersao(versaoId));
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const excluir = useServerFn(excluirFotoFn);
	const { ambiente, foto } = versao;
	const daFoto = {
		to: "/app/ambientes/$ambienteId/fotos/$imagemId",
		params: { ambienteId: ambiente.id, imagemId: foto.id },
	} as const;

	return (
		<Tela topo={<Voltar {...daFoto}>Foto e versões</Voltar>}>
			<h1 className="mt-3 text-[1.625rem]">Antes e depois</h1>
			<p className="mt-1 mb-4 break-words text-linha-suave">{versao.pedido}</p>
			<div className="grid gap-x-10 gap-y-8 lg:grid-cols-[3fr_2fr]">
				<div className="flex flex-col gap-3.5">
					<AntesEDepois
						antesId={foto.id}
						depoisId={versao.id}
						largura={foto.largura}
						altura={foto.altura}
						nome={ambiente.nome}
					/>
					<AcoesDaVersao
						versaoId={versao.id}
						favorita={versao.favorita}
						ambiente={ambiente.nome}
					/>
				</div>
				<PedirMudanca
					baseId={versao.id}
					rotulo="Quer ajustar alguma coisa nesta versão?"
					acao="Pedir ajuste"
					aoPedir={() => navigate({ ...daFoto, hash: "versoes" })}
				/>
			</div>
			<div className="mt-24 flex flex-col sm:self-start">
				<Excluir
					rotulo="Excluir versão"
					pergunta="Excluir esta versão? Não dá para desfazer."
					aoConfirmar={async () => {
						await excluir({ data: { imagemId: versaoId } });
						await queryClient.invalidateQueries({ queryKey: ["fotos"] });
						await navigate({ ...daFoto, replace: true });
						queryClient.removeQueries({ queryKey: ["versoes", versaoId] });
						await queryClient.invalidateQueries({ queryKey: ["ambientes"] });
					}}
				/>
			</div>
		</Tela>
	);
}
