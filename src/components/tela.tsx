import { Link, type LinkProps } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { estiloLink } from "./botao";
import { IconeVoltar } from "./icones";

// Moldura comum das telas do app: topo, conteúdo e ações fixas embaixo.
export function Tela({
	topo,
	acoes,
	estreita = false,
	children,
}: {
	topo?: ReactNode;
	acoes?: ReactNode;
	estreita?: boolean;
	children: ReactNode;
}) {
	const largura = estreita ? "max-w-xl" : "max-w-5xl";
	return (
		<main className="flex min-h-dvh flex-col">
			<div
				className={`mx-auto flex w-full flex-1 flex-col px-4 pt-3 pb-8 ${largura}`}
			>
				{topo}
				{children}
			</div>
			{acoes && (
				<div className="sticky bottom-0 bg-garrafa pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
					<div
						className={`mx-auto flex w-full flex-col gap-3 px-4 sm:flex-row ${largura}`}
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
		<Link {...link} className={`${estiloLink} self-start`}>
			<IconeVoltar />
			{children}
		</Link>
	);
}
