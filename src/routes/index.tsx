import { createFileRoute, Link } from "@tanstack/react-router";
import { estilos } from "../components/botao";
import { Amostra } from "../components/tecido";

export const Route = createFileRoute("/")({ component: PaginaInicial });

// Página provisória. A versão completa, com hero e contato, é da Fase 5.
function PaginaInicial() {
	return (
		<main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-6 px-4 py-12">
			<div className="grid max-w-72 grid-cols-3 gap-3">
				{[0, 1, 2].map((padrao) => (
					<Amostra key={padrao} padrao={padrao} className="w-full" />
				))}
			</div>
			<h1 className="text-5xl">Meu Canto</h1>
			<p className="text-xl">
				Fotografe um cômodo, conte o que imagina e veja como ele pode ficar.
			</p>
			<Link to="/entrar" className={`${estilos.principal} sm:self-start`}>
				Entrar
			</Link>
		</main>
	);
}
