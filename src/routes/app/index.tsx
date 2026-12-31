import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { estiloLink, estilos } from "../../components/botao";
import { IconeEstilo } from "../../components/icones";
import { Amostra, FaixaDeEnvio } from "../../components/tecido";
import { Tela } from "../../components/tela";
import { consultaAmbientes } from "../../lib/ambientes";
import { type Envio, useEnvios } from "../../lib/envios";
import { contarFotos, enderecoDaFoto } from "../../lib/texto";

export const Route = createFileRoute("/app/")({
	loader: ({ context }) => context.queryClient.fetchQuery(consultaAmbientes),
	head: () => ({ meta: [{ title: "Seus ambientes | Meu Canto" }] }),
	component: SeusAmbientes,
});

type Ambiente = Awaited<
	ReturnType<NonNullable<typeof consultaAmbientes.queryFn>>
>[number];

function SeusAmbientes() {
	const { data: ambientes } = useSuspenseQuery(consultaAmbientes);
	const { envios } = useEnvios();

	return (
		<Tela
			topo={
				<header className="flex items-center justify-between gap-4 pb-3">
					<h1 className="text-[2.125rem]">Seus ambientes</h1>
					<Link to="/app/conta" className={estiloLink}>
						Conta
					</Link>
				</header>
			}
			acoes={
				<div className="flex w-full gap-3">
					<Link
						to="/app/novo"
						className={`${estilos.principal} flex-1 sm:flex-none`}
					>
						{ambientes.length === 0 ? "Criar o primeiro" : "Novo ambiente"}
					</Link>
					{ambientes.length > 0 && (
						<Link to="/app/estilos" className={estilos.secundario}>
							<IconeEstilo />
							Estilos
						</Link>
					)}
				</div>
			}
		>
			{ambientes.length === 0 ? (
				<PrimeiroAmbiente />
			) : (
				<ul className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
					{ambientes.map((ambiente) => (
						<li key={ambiente.id}>
							<CartaoDeAmbiente
								ambiente={ambiente}
								envios={envios.filter(
									(envio) => envio.ambienteId === ambiente.id,
								)}
							/>
						</li>
					))}
				</ul>
			)}
		</Tela>
	);
}

function CartaoDeAmbiente({
	ambiente,
	envios,
}: {
	ambiente: Ambiente;
	envios: Envio[];
}) {
	const capa = ambiente.capaId
		? enderecoDaFoto(ambiente.capaId, "miniatura")
		: envios[0]?.previa;
	const comErro = envios.some((envio) => envio.estado === "erro");
	const andamento = envios.filter((envio) => envio.estado !== "erro");
	const fracao =
		andamento.reduce((soma, envio) => soma + envio.fracao, 0) /
		(andamento.length || 1);

	return (
		<Link
			to="/app/ambientes/$ambienteId"
			params={{ ambienteId: ambiente.id }}
			className="block overflow-hidden rounded-canto bg-feltro transition-colors duration-150 hover:bg-feltro-claro active:bg-feltro-claro"
		>
			{capa && (
				<img
					src={capa}
					alt=""
					className="aspect-[19/10] w-full bg-tinta/40 object-cover"
				/>
			)}
			{andamento.length > 0 && (
				<FaixaDeEnvio
					padrao={ambiente.padrao}
					fracao={fracao}
					rotulo={`Enviando para ${ambiente.nome}`}
				/>
			)}
			<div className="flex items-center gap-3.5 px-3.5 py-3">
				<Amostra padrao={ambiente.padrao} />
				<div className="min-w-0">
					<h2 className="text-[1.625rem] break-words">{ambiente.nome}</h2>
					<p
						className={`mt-1 text-[1.0625rem] ${comErro ? "text-aviso" : "text-linha-suave"}`}
					>
						{comErro
							? "Uma foto não foi enviada"
							: andamento.length > 0
								? `Enviando ${contarFotos(andamento.length)}`
								: contarFotos(ambiente.totalDeFotos)}
					</p>
				</div>
			</div>
		</Link>
	);
}

function PrimeiroAmbiente() {
	return (
		<div className="flex flex-1 flex-col justify-center gap-6 py-8">
			<div className="grid max-w-72 grid-cols-3 gap-3">
				{[0, 1, 2, 3, 4, 5].map((padrao) => (
					<Amostra key={padrao} padrao={padrao} className="w-full" />
				))}
			</div>
			<p className="max-w-md text-xl">
				Cada ambiente da casa ganha um tecido só dele. Crie o primeiro, como a
				sala ou o quarto, e guarde nele as fotos de como está hoje.
			</p>
		</div>
	);
}
