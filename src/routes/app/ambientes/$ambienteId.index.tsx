import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { type CSSProperties, useEffect } from "react";
import { Botao, estilos } from "../../../components/botao";
import { EscolherFoto } from "../../../components/escolher-foto";
import {
	IconeAjustes,
	IconeFechar,
	IconeTrocar,
} from "../../../components/icones";
import { Pendurada } from "../../../components/pendurada";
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
	escreverDataCurta,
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
							className={estilos.secundario}
						>
							<IconeAjustes />
							Ajustes
						</Link>
					</div>
					<div className="mt-2 mb-6 flex items-center gap-4">
						<Amostra padrao={ambiente.padrao} className="size-[5.5rem]" />
						<h1 className="min-w-0 text-[2.125rem] break-words">
							{ambiente.nome}
						</h1>
					</div>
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
				<section aria-labelledby="favoritas" className="mb-7">
					<h2 id="favoritas" className="mb-3 text-[1.625rem]">
						Favoritas
					</h2>
					<ul className="-mx-4 flex gap-2 overflow-x-auto border-t-2 border-feltro-claro px-4 [scrollbar-width:thin] sm:mx-0 sm:px-0">
						{ambiente.favoritas.map((versao, posicao) => (
							<li key={versao.id} className="shrink-0">
								<Link
									to="/app/ambientes/$ambienteId/fotos/$imagemId"
									params={{ ambienteId, imagemId: versao.fotoId }}
									search={{ versao: versao.id }}
									className="group relative block h-40 w-28 overflow-hidden focus-visible:-outline-offset-3 sm:h-52 sm:w-[8.75rem]"
								>
									<Pendurada>
										<img
											src={enderecoDaFoto(versao.id, "miniatura")}
											alt={`Versão favorita ${posicao + 1} de ${ambiente.nome}`}
											className="size-full bg-tinta/40 object-cover"
										/>
									</Pendurada>
								</Link>
							</li>
						))}
					</ul>
				</section>
			)}

			{ambiente.fotos.length > 0 ? (
				<section aria-labelledby="fotos">
					<h2
						id="fotos"
						className={
							ambiente.favoritas.length > 0 ? "mb-3 text-[1.625rem]" : "sr-only"
						}
					>
						Fotos
					</h2>
					<ul
						className={`galeria ${ambiente.fotos.length === 1 ? "[--altura:min(24rem,55dvh)]" : "[--altura:9rem] sm:[--altura:14rem]"}`}
					>
						{ambiente.fotos.map((foto, posicao) => (
							<li
								key={foto.id}
								style={
									{ "--razao": foto.largura / foto.altura } as CSSProperties
								}
							>
								<Link
									to="/app/ambientes/$ambienteId/fotos/$imagemId"
									params={{ ambienteId, imagemId: foto.id }}
									className="block transition-opacity duration-150 hover:opacity-90"
								>
									<img
										src={enderecoDaFoto(foto.id, "miniatura")}
										alt={`Foto de ${ambiente.nome}`}
										width={foto.largura}
										height={foto.altura}
										loading={posicao > 5 ? "lazy" : undefined}
										className="h-auto w-full bg-tinta/40"
									/>
									<span className="block pt-2 text-[1.0625rem] leading-snug text-linha-suave">
										{escreverDataCurta(foto.criadoEm)}
										{(foto.emAndamento || foto.versoes > 0) && (
											<span className="block font-semibold text-linha">
												{foto.emAndamento
													? "Criando imagem..."
													: contarVersoes(foto.versoes)}
											</span>
										)}
									</span>
								</Link>
							</li>
						))}
					</ul>
				</section>
			) : (
				envios.length === 0 && (
					<p className="max-w-md text-xl">
						Tire uma foto de como está hoje. De um canto do cômodo e com
						bastante luz, aparece mais.
					</p>
				)
			)}
		</Tela>
	);
}

function FotoEmEnvio({ envio, padrao }: { envio: Envio; padrao: number }) {
	const queryClient = useQueryClient();
	return (
		<div className="overflow-hidden bg-feltro">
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
					<div className="flex flex-wrap gap-x-9">
						{envio.erro.podeRepetir && (
							<Botao
								estilo="secundario"
								onClick={() => tentarDeNovo(queryClient, envio.id)}
							>
								<IconeTrocar />
								Tentar de novo
							</Botao>
						)}
						<Botao estilo="secundario" onClick={() => descartarEnvio(envio.id)}>
							<IconeFechar />
							Descartar
						</Botao>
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
