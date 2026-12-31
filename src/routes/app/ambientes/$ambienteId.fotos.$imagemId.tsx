import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { type CSSProperties, useState } from "react";
import { z } from "zod";
import { AcoesDaVersao } from "../../../components/acoes-da-versao";
import { Ampliar } from "../../../components/ampliar";
import { AntesEDepois } from "../../../components/antes-e-depois";
import { Botao, estilos } from "../../../components/botao";
import { Excluir } from "../../../components/excluir";
import { IconeCoracao, IconeTrocar } from "../../../components/icones";
import { Ideias } from "../../../components/ideias";
import { PedirMudanca } from "../../../components/pedir-mudanca";
import { Pendurada } from "../../../components/pendurada";
import { FaixaEmTrabalho } from "../../../components/tecido";
import { Tela, Voltar } from "../../../components/tela";
import { excluirFotoFn } from "../../../lib/ambientes";
import { consultaConversa } from "../../../lib/conversa";
import { consultaEstilos } from "../../../lib/estilos";
import {
	consultaFoto,
	emAndamento,
	repetirGeracaoFn,
} from "../../../lib/geracoes";
import {
	contarVersoes,
	enderecoDaFoto,
	escreverData,
	escreverPedido,
	MENSAGEM_DE_ERRO,
	MENSAGEM_DE_RECUSA,
} from "../../../lib/texto";

export const Route = createFileRoute(
	"/app/ambientes/$ambienteId/fotos/$imagemId",
)({
	validateSearch: z.object({
		// A versão à mostra, ou o pedido que ainda vai virar uma.
		versao: z.uuid().optional().catch(undefined),
		// Na foto original, a aba de ideias no lugar da de pedir mudança.
		ver: z.literal("ideias").optional().catch(undefined),
	}),
	loaderDeps: ({ search }) => ({ ideias: search.ver === "ideias" }),
	loader: ({ context, params, deps }) =>
		Promise.all([
			deps.ideias &&
				context.queryClient.fetchQuery(consultaConversa(params.imagemId)),
			context.queryClient.fetchQuery(consultaFoto(params.imagemId)),
			context.queryClient.fetchQuery(consultaEstilos),
		]),
	head: () => ({ meta: [{ title: "Foto | Meu Canto" }] }),
	component: PaginaDaFoto,
});

type Foto = Awaited<
	ReturnType<NonNullable<ReturnType<typeof consultaFoto>["queryFn"]>>
>;
type Geracao = Foto["geracoes"][number];

// O que dá para escolher: a foto, cada versão e os pedidos sem imagem ainda.
type Amostra = {
	id: string;
	geracao?: Geracao;
	versao?: Geracao["versoes"][number];
};

const listarAmostras = (foto: Foto): Amostra[] => [
	{ id: foto.id },
	...foto.geracoes.flatMap((geracao): Amostra[] =>
		geracao.versoes.length > 0
			? geracao.versoes.map((versao) => ({ id: versao.id, geracao, versao }))
			: [{ id: geracao.id, geracao }],
	),
];

function PaginaDaFoto() {
	const { imagemId } = Route.useParams();
	const { versao: pedida, ver } = Route.useSearch();
	const { data: foto } = useSuspenseQuery(consultaFoto(imagemId));
	const queryClient = useQueryClient();
	const navigate = useNavigate({ from: Route.fullPath });
	const excluir = useServerFn(excluirFotoFn);
	const { ambiente } = foto;

	const amostras = listarAmostras(foto);
	// Quem acompanha um pedido vê a versão dele assim que fica pronta.
	const atual =
		amostras.find(({ id }) => id === pedida) ??
		amostras.find(({ geracao }) => geracao?.id === pedida) ??
		amostras[0];
	const { geracao, versao } = atual;
	const emIdeias = !geracao && ver === "ideias";
	const totalDeVersoes = amostras.filter((amostra) => amostra.versao).length;

	const mostrar = (id: string, noLugar: boolean) =>
		navigate({
			search: { versao: id === foto.id ? undefined : id },
			replace: true,
			resetScroll: !noLugar,
		});

	async function excluirVersao(versaoId: string) {
		await excluir({ data: { imagemId: versaoId } });
		await mostrar(foto.id, true);
		await queryClient.invalidateQueries({ queryKey: ["fotos"] });
		await queryClient.invalidateQueries({ queryKey: ["ambientes"] });
	}

	async function excluirFoto() {
		await excluir({ data: { imagemId } });
		await navigate({
			to: "/app/ambientes/$ambienteId",
			params: { ambienteId: ambiente.id },
			search: {},
			replace: true,
		});
		queryClient.removeQueries({ queryKey: ["fotos", imagemId] });
		await queryClient.invalidateQueries({ queryKey: ["ambientes"] });
	}

	return (
		<Tela largura="larga">
			<div
				className={`mesa ${emIdeias ? "mesa-de-ideias" : ""}`}
				style={{ "--razao": foto.largura / foto.altura } as CSSProperties}
			>
				<div className="flex md:col-span-2">
					<Voltar
						to="/app/ambientes/$ambienteId"
						params={{ ambienteId: ambiente.id }}
					>
						{ambiente.nome}
					</Voltar>
				</div>

				{/* Fica parada enquanto as ideias ao lado rolam. */}
				<div className="min-w-0 md:sticky md:top-3 md:self-start">
					<div className="mesa-foto relative mx-auto overflow-hidden bg-tinta/40">
						{versao ? (
							<AntesEDepois
								key={versao.id}
								antesId={foto.id}
								depoisId={versao.id}
								deitada={foto.largura > foto.altura}
								nome={ambiente.nome}
								recemChegada={pedida === geracao?.id}
							/>
						) : (
							<FotoOriginal foto={foto} apagada={Boolean(geracao)} />
						)}
						{geracao && emAndamento(geracao.status) && (
							<div className="absolute inset-x-0 bottom-0">
								<FaixaEmTrabalho
									padrao={ambiente.padrao}
									rotulo="Criando a imagem"
								/>
							</div>
						)}
					</div>
					{amostras.length > 1 && (
						<Amostras
							amostras={amostras}
							atualId={atual.id}
							padrao={ambiente.padrao}
							aoEscolher={(id) => mostrar(id, true)}
						/>
					)}
				</div>

				<div className="flex min-w-0 flex-col gap-4 max-md:mt-5">
					{geracao ? (
						<SobreOPedido key={geracao.id} geracao={geracao} />
					) : (
						<>
							<h1 className="sr-only">Foto de {escreverData(foto.criadoEm)}</h1>
							<Abas />
						</>
					)}

					{versao && (
						<AcoesDaVersao
							key={versao.id}
							fotoId={foto.id}
							versaoId={versao.id}
							favorita={versao.favorita}
							ambiente={ambiente.nome}
						>
							<Excluir
								rotulo="Excluir"
								pergunta="Excluir esta versão? Não dá para desfazer."
								aoConfirmar={() => excluirVersao(versao.id)}
							/>
						</AcoesDaVersao>
					)}

					{geracao && !versao ? (
						<SemImagemAinda geracao={geracao} />
					) : emIdeias ? (
						<Ideias
							fotoId={foto.id}
							padrao={ambiente.padrao}
							aoPedir={(geracaoId) => mostrar(geracaoId, false)}
						/>
					) : (
						<div className={versao ? "border-t-2 border-feltro pt-4" : ""}>
							<PedirMudanca
								key={atual.id}
								baseId={atual.id}
								rotulo={
									versao ? "Quer ajustar algo nela?" : "O que você quer mudar?"
								}
								acao={versao ? "Pedir ajuste" : "Criar imagem"}
								aoPedir={(geracaoId) => mostrar(geracaoId, false)}
							/>
						</div>
					)}

					{!geracao && !emIdeias && (
						<div className="flex flex-wrap items-center justify-between gap-x-6 border-t-2 border-feltro pt-2">
							<Excluir
								rotulo="Excluir foto"
								pergunta={
									totalDeVersoes === 0
										? "Excluir esta foto e as ideias sobre ela? Não dá para desfazer."
										: `Excluir esta foto, as ideias e ${contarVersoes(totalDeVersoes)}? Não dá para desfazer.`
								}
								aoConfirmar={excluirFoto}
							/>
							<p className="text-linha-suave">{escreverData(foto.criadoEm)}</p>
						</div>
					)}
				</div>
			</div>
		</Tela>
	);
}

// O que fazer com a foto: dizer o que mudar ou pedir ideias sobre ela.
function Abas() {
	const aba =
		"-mb-0.5 border-b-3 border-transparent py-2 font-nome text-[1.625rem] leading-[1.1] text-linha-suave/75 transition-colors duration-150 hover:text-linha aria-[current=page]:border-linha aria-[current=page]:text-linha";
	return (
		<nav
			aria-label="O que fazer com a foto"
			className="flex gap-7 border-b-2 border-feltro"
		>
			<Link
				from={Route.fullPath}
				search={{}}
				replace
				resetScroll={false}
				activeOptions={{ exact: true }}
				className={aba}
			>
				Pedir mudança
			</Link>
			<Link
				from={Route.fullPath}
				search={{ ver: "ideias" }}
				replace
				resetScroll={false}
				activeOptions={{ exact: true }}
				className={aba}
			>
				Ideias
			</Link>
		</nav>
	);
}

function FotoOriginal({ foto, apagada }: { foto: Foto; apagada: boolean }) {
	const nome = `${foto.ambiente.nome}, como está hoje`;
	const endereco = enderecoDaFoto(foto.id, "original");
	return (
		<>
			<img
				src={endereco}
				alt={nome}
				className={`size-full object-cover ${apagada ? "opacity-50" : ""}`}
			/>
			<Ampliar nome={nome} deitada={foto.largura > foto.altura}>
				<img
					src={endereco}
					alt={nome}
					className="absolute inset-0 size-full object-contain"
				/>
			</Ampliar>
		</>
	);
}

// A foto e as versões, penduradas embaixo da que está à mostra.
function Amostras({
	amostras,
	atualId,
	padrao,
	aoEscolher,
}: {
	amostras: Amostra[];
	atualId: string;
	padrao: number;
	aoEscolher: (id: string) => void;
}) {
	return (
		<fieldset className="min-w-0 max-md:-mx-4">
			<legend className="sr-only">Escolha o que ver</legend>
			<div className="flex gap-2 overflow-x-auto [scrollbar-width:thin] max-md:px-4">
				{amostras.map(({ id, geracao, versao }) => (
					<label
						key={id}
						className="group relative h-28 max-w-26 min-w-[4.375rem] flex-1 cursor-pointer overflow-hidden has-focus-visible:outline-3 has-focus-visible:-outline-offset-3 has-focus-visible:outline-mostarda"
					>
						<input
							type="radio"
							name="amostra"
							className="sr-only"
							checked={id === atualId}
							onChange={() => aoEscolher(id)}
						/>
						<Pendurada>
							{geracao && !versao ? (
								emAndamento(geracao.status) ? (
									<FaixaEmTrabalho
										padrao={padrao}
										rotulo={`Criando: ${escreverPedido(geracao.pedido)}`}
										className="h-full"
									/>
								) : (
									<span className="flex size-full items-center justify-center bg-feltro pt-2 text-[1.0625rem] font-semibold text-aviso">
										Falhou
									</span>
								)
							) : (
								<img
									src={enderecoDaFoto(id, "miniatura")}
									alt={
										geracao ? escreverPedido(geracao.pedido) : "Foto original"
									}
									className="size-full bg-tinta/40 object-cover brightness-75 transition-[filter] duration-300 group-hover:brightness-100 group-has-checked:brightness-100"
								/>
							)}
							{versao?.favorita && (
								<span className="absolute right-0 bottom-5 bg-tinta/75 p-0.5 *:size-5">
									<IconeCoracao cheio />
									<span className="sr-only">Favorita</span>
								</span>
							)}
						</Pendurada>
					</label>
				))}
			</div>
		</fieldset>
	);
}

// O pedido é o título da versão. Os muito longos começam recolhidos.
function SobreOPedido({ geracao }: { geracao: Geracao }) {
	const [inteiro, setInteiro] = useState(false);
	const pedido = escreverPedido(geracao.pedido);
	const longo = pedido.length > 140;
	return (
		<div>
			<h1
				className={`text-[1.625rem] break-words ${longo && !inteiro ? "line-clamp-3" : ""}`}
			>
				{pedido}
			</h1>
			{longo && (
				<button
					type="button"
					aria-expanded={inteiro}
					onClick={() => setInteiro((atual) => !atual)}
					className={estilos.secundario}
				>
					{inteiro ? "Ver menos" : "Ver o pedido inteiro"}
				</button>
			)}
			{geracao.estilo && !geracao.pedido.includes(geracao.estilo) && (
				<p className="mt-1.5 text-linha-suave">Com o estilo {geracao.estilo}</p>
			)}
			{geracao.ehAjuste && (
				<p className="mt-1.5 text-linha-suave">Ajuste de outra versão</p>
			)}
		</div>
	);
}

function SemImagemAinda({ geracao }: { geracao: Geracao }) {
	if (geracao.status === "erro") {
		return (
			<TentarDeNovo geracaoId={geracao.id} erro={geracao.erro ?? "falhou"} />
		);
	}
	return (
		<output className="text-xl">
			Criando a imagem. Costuma levar menos de um minuto. Pode sair daqui: ela
			fica guardada.
		</output>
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
		<div role="alert" className="flex flex-col items-start gap-3">
			<p className="text-xl text-aviso">{recusa || MENSAGEM_DE_ERRO[erro]}</p>
			{/* Repetir o mesmo texto recusado daria o mesmo resultado. */}
			{erro !== "recusado" && (
				<Botao disabled={ocupado} onClick={tentar}>
					<IconeTrocar />
					{ocupado ? "Um instante..." : "Tentar de novo"}
				</Botao>
			)}
		</div>
	);
}
