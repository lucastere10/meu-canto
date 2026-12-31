import { Link } from "@tanstack/react-router";
import { Botao, estilos } from "./botao";
import { Tela } from "./tela";

export function NaoEncontrada() {
	return (
		<Tela largura="estreita">
			<h1 className="mt-10 text-4xl">Não encontramos esta página</h1>
			<p className="mt-4">Ela pode ter sido excluída ou o endereço mudou.</p>
			<Link to="/app" className={`${estilos.principal} mt-6 self-start`}>
				Ver seus ambientes
			</Link>
		</Tela>
	);
}

export function Erro() {
	return (
		<Tela largura="estreita">
			<h1 className="mt-10 text-4xl">Esta página não abriu</h1>
			<p className="mt-4 mb-6">Confira a internet e tente de novo.</p>
			<Botao className="self-start" onClick={() => window.location.reload()}>
				Tentar de novo
			</Botao>
		</Tela>
	);
}

export function Abrindo() {
	return (
		<Tela>
			<output className="mt-10 text-linha-suave">Abrindo...</output>
		</Tela>
	);
}
