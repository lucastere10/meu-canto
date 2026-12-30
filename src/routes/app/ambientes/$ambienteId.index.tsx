import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { Botao, estiloLink, estilos } from "../../../components/botao";
import { EscolherFoto } from "../../../components/escolher-foto";
import { IconeConversa } from "../../../components/icones";
import { Amostra, FaixaDeEnvio } from "../../../components/tecido";
import { Tela, Voltar } from "../../../components/tela";
import { consultaAmbiente } from "../../../lib/ambientes";
import {
	descartarEnvio,
	type Envio,
	limparAviso,
	tentarDeNovo,
	useEnvios,
} from "../../../lib/envios";
import {
	contarVersoes,
	enderecoDaFoto,
	escreverData,
} from "../../../lib/texto";

export const Route = createFileRoute("/app/ambientes/$ambienteId/")({
	loader: ({ context, params }) =>
		context.queryClient.fetchQuery(consultaAmbiente(params.ambienteId)),
	head: ({ loaderData }) => ({
		meta: [{ title: `${loaderData?.nome ?? "Ambiente"} | Meu Canto` }],
	}),
	component: PaginaDoAmbiente,
});

function PaginaDoAmbiente() {
	const { ambienteId } = Route.useParams();
	const { data: ambiente } = useSuspenseQuery(consultaAmbiente(ambienteId));
	const situacao = useEnvios();
	const envios = situacao.envios.filter(
		(envio) => envio.ambienteId === ambienteId,
	);
	const guardadas =
		situacao.guardadas?.ambienteId === ambienteId
			? situacao.guardadas.quantidade
			: 0;

	useEffect(() => limparAviso, []);

	return (
		<Tela
			topo={
				<header>
					<div className="flex items-center justify-between gap-4">
						<Voltar to="/app">Seus ambientes</Voltar>
						<Link
							to="/app/ambientes/$ambienteId/ajustes"
							params={{ ambienteId }}
							className={estiloLink}
						>
							Ajustes
						</Link>
					</div>
					<div className="mt-3 mb-5 flex items-center gap-3.5">
						<Amostra padrao={ambiente.padrao} />
						<h1 className="min-w-0 text-[2.125rem] break-words">
							{ambiente.nome}
						</h1>
					</div>
					{ambiente.fotos.length > 0 && (
						<Link
							to="/app/ambientes/$ambienteId/conversa"
							params={{ ambienteId }}
							className={`${estilos.secundario} mb-6 w-full sm:w-auto`}
						>
							<IconeConversa />
							Pedir ideias
						</Link>
					)}
				</header>
			}
			acoes={<EscolherFoto ambienteId={ambienteId} />}
		>
			<output className="block">
				{guardadas > 0 && (
					<span className="mb-4 block text-xl">
						{guardadas === 1
							? "Foto guardada."
							: `${guardadas} fotos guardadas.`}
					</span>
				)}
			</output>

			{envios.length > 0 && (
				<ul className="mb-3.5 grid gap-3.5 sm:grid-cols-2">
					{envios.map((envio) => (
						<li key={envio.id}>
							<FotoEmEnvio envio={envio} padrao={ambiente.padrao} />
						</li>
					))}
				</ul>
			)}

			{ambiente.favoritas.length > 0 && (
				<>
					<h2 className="mb-3 text-[1.625rem]">Favoritas</h2>
					<ul className="mb-8 grid grid-cols-2 gap-3.5 lg:grid-cols-3">
						{ambiente.favoritas.map((versao, posicao) => (
							<li key={versao.id}>
								<Link
									to="/app/ambientes/$ambienteId/versoes/$versaoId"
									params={{ ambienteId, versaoId: versao.id }}
									className="block overflow-hidden rounded-canto transition-opacity duration-150 hover:opacity-90"
								>
									<img
										src={enderecoDaFoto(versao.id, "miniatura")}
										alt={`Versão favorita ${posicao + 1} de ${ambiente.nome}`}
										width={versao.largura}
										height={versao.altura}
										className="aspect-[4/3] w-full bg-tinta/40 object-cover"
									/>
								</Link>
							</li>
						))}
					</ul>
					<h2 className="mb-3 text-[1.625rem]">Fotos</h2>
				</>
			)}

			{ambiente.fotos.length > 0 ? (
				<ul className="grid grid-cols-2 gap-3.5 lg:grid-cols-3">
					{ambiente.fotos.map((foto, posicao) => (
						<li key={foto.id} className="first:col-span-2">
							<Link
								to="/app/ambientes/$ambienteId/fotos/$imagemId"
								params={{ ambienteId, imagemId: foto.id }}
								className="block overflow-hidden rounded-canto bg-feltro transition-colors duration-150 hover:bg-feltro-claro"
							>
								<img
									src={enderecoDaFoto(foto.id, "miniatura")}
									alt={`Foto de ${ambiente.nome}`}
									width={foto.largura}
									height={foto.altura}
									loading={posicao > 3 ? "lazy" : undefined}
									className="aspect-[4/3] w-full bg-tinta/40 object-cover"
								/>
								<span className="block px-3 py-2 text-[1.0625rem] text-linha-suave">
									{escreverData(foto.criadoEm)}
									{(foto.emAndamento || foto.versoes > 0) && (
										<span className="block font-semibold text-linha">
											{foto.emAndamento
												? "Criando opções..."
												: contarVersoes(foto.versoes)}
										</span>
									)}
								</span>
							</Link>
						</li>
					))}
				</ul>
			) : (
				envios.length === 0 && (
					<p className="max-w-md text-xl">
						Tire uma foto de como este ambiente está hoje. De um canto do
						cômodo, com a luz acesa ou a cortina aberta, aparece mais.
					</p>
				)
			)}
		</Tela>
	);
}

function FotoEmEnvio({ envio, padrao }: { envio: Envio; padrao: number }) {
	const queryClient = useQueryClient();
	return (
		<div className="overflow-hidden rounded-canto bg-feltro">
			{envio.erro?.podeRepetir !== false && (
				<img
					src={envio.previa}
					alt=""
					className="aspect-[4/3] w-full bg-tinta/40 object-cover"
				/>
			)}
			{envio.erro ? (
				<div role="alert" className="flex flex-col gap-3 p-3.5">
					<p className="text-aviso">{envio.erro.texto}</p>
					<div className="flex flex-wrap items-center gap-x-6 gap-y-2">
						{envio.erro.podeRepetir && (
							<Botao
								estilo="secundario"
								onClick={() => tentarDeNovo(queryClient, envio.id)}
							>
								Tentar de novo
							</Botao>
						)}
						<button
							type="button"
							onClick={() => descartarEnvio(envio.id)}
							className={estiloLink}
						>
							Descartar
						</button>
					</div>
				</div>
			) : (
				<>
					<FaixaDeEnvio
						padrao={padrao}
						fracao={envio.fracao}
						rotulo="Enviando a foto"
					/>
					<p className="px-3.5 py-3">
						{envio.estado === "esperando"
							? "Na fila para enviar"
							: envio.fracao < 1
								? "Enviando a foto..."
								: "Guardando a foto..."}
					</p>
				</>
			)}
		</div>
	);
}
