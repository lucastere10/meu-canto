import { Link, type LinkProps } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { estilos } from "./botao";
import { IconeVoltar } from "./icones";

const LARGURAS = {
	// Formulários e listas de texto.
	estreita: "max-w-xl",
	// Galerias.
	media: "max-w-5xl",
	// Telas em que a foto divide o espaço com outra coisa.
	larga: "max-w-7xl",
};

// Moldura comum das telas do app: topo, conteúdo e ações fixas embaixo, ao
// alcance do polegar. Em telas maiores, elas vêm logo depois do conteúdo.
export function Tela({
	topo,
	acoes,
	largura = "media",
	children,
}: {
	topo?: ReactNode;
	acoes?: ReactNode;
	largura?: keyof typeof LARGURAS;
	children: ReactNode;
}) {
	const limite = LARGURAS[largura];
	return (
		<main className="flex min-h-dvh flex-col">
			<div
				className={`mx-auto flex w-full flex-1 flex-col px-4 pt-3 pb-8 ${acoes ? "sm:flex-none" : ""} ${limite}`}
			>
				{topo}
				{children}
			</div>
			{acoes && (
				<div className="sticky bottom-0 z-10 bg-garrafa pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
					<div
						className={`mx-auto flex w-full items-center justify-between gap-3 px-4 sm:justify-start ${limite}`}
					>
						{acoes}
					</div>
				</div>
			)}
		</main>
	);
}

export function Voltar({
	children,
	...link
}: Pick<LinkProps, "to" | "params"> & { children: ReactNode }) {
	return (
		<Link {...link} className={estilos.secundario}>
			<IconeVoltar />
			{children}
		</Link>
	);
}
