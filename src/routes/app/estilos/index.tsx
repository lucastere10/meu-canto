import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { estilos as estilosDeBotao } from "../../../components/botao";
import { IconeAvancar } from "../../../components/icones";
import { Tela, Voltar } from "../../../components/tela";
import { consultaEstilos } from "../../../lib/estilos";
import { prontosSemRepetir } from "../../../lib/estilos-prontos";

export const Route = createFileRoute("/app/estilos/")({
	loader: ({ context }) => context.queryClient.fetchQuery(consultaEstilos),
	head: () => ({ meta: [{ title: "Estilos | Meu Canto" }] }),
	component: Estilos,
});

const linha =
	"-mx-4 flex items-center gap-4 px-4 py-3 transition-colors duration-150 hover:bg-feltro active:bg-feltro";

function Estilos() {
	const { data: estilos } = useSuspenseQuery(consultaEstilos);
	const prontos = prontosSemRepetir(estilos);
	return (
		<Tela
			largura="estreita"
			topo={<Voltar to="/app">Seus ambientes</Voltar>}
			acoes={
				<Link to="/app/estilos/novo" className={estilosDeBotao.principal}>
					Novo estilo
				</Link>
			}
		>
			<h1 className="mt-2 mb-2 text-[2.125rem]">Estilos</h1>
			<p className="mb-5 text-xl">Toque em um para deixar do seu jeito.</p>
			{estilos.length > 0 && (
				<Lista titulo="Seus">
					{estilos.map((estilo) => (
						<li key={estilo.id}>
							<Link
								to="/app/estilos/$estiloId"
								params={{ estiloId: estilo.id }}
								className={linha}
							>
								<Conteudo {...estilo} />
							</Link>
						</li>
					))}
				</Lista>
			)}
			{prontos.length > 0 && (
				<Lista titulo="Já vêm prontos">
					{prontos.map((pronto) => (
						<li key={pronto.id}>
							<Link
								to="/app/estilos/novo"
								search={{ pronto: pronto.id }}
								className={linha}
							>
								<Conteudo {...pronto} />
							</Link>
						</li>
					))}
				</Lista>
			)}
		</Tela>
	);
}

function Lista({ titulo, children }: { titulo: string; children: ReactNode }) {
	return (
		<section className="mb-7">
			<h2 className="mb-2 font-sans text-[1.0625rem] text-linha-suave">
				{titulo}
			</h2>
			<ul className="divide-y-2 divide-feltro border-y-2 border-feltro">
				{children}
			</ul>
		</section>
	);
}

function Conteudo({ nome, descricao }: { nome: string; descricao: string }) {
	return (
		<>
			<div className="min-w-0 flex-1">
				<h3 className="font-nome text-[1.625rem] leading-[1.1] break-words">
					{nome}
				</h3>
				{/* O texto inteiro aparece ao abrir o estilo. */}
				<p className="mt-1 line-clamp-2 break-words text-linha-suave">
					{descricao}
				</p>
			</div>
			<IconeAvancar />
		</>
	);
}
