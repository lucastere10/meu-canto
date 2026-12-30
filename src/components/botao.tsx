import type { ComponentProps } from "react";

const base =
	"inline-flex min-h-[3.75rem] items-center justify-center gap-3 rounded-canto px-6 text-xl transition-colors duration-150 disabled:cursor-default disabled:opacity-60 aria-disabled:opacity-60";

export const estilos = {
	principal: `${base} bg-mostarda font-bold text-tinta hover:bg-mostarda-clara active:bg-mostarda-clara`,
	secundario: `${base} border-2 border-linha-suave font-semibold text-linha hover:bg-feltro active:bg-feltro-claro`,
	excluir: `${base} border-2 border-aviso font-semibold text-aviso hover:bg-feltro active:bg-feltro-claro`,
};

export const estiloLink =
	"inline-flex min-h-12 items-center gap-2 font-semibold text-linha underline decoration-linha-suave/60 decoration-2 underline-offset-[6px] hover:decoration-mostarda";

export const estiloOpcao =
	"min-h-12 rounded-canto bg-feltro px-4 py-2 text-left font-semibold transition-colors duration-150 hover:bg-feltro-claro aria-pressed:bg-linha aria-pressed:text-tinta";

export const estiloCampo =
	"min-h-[3.75rem] w-full rounded-canto border-2 border-transparent bg-linha px-4 text-xl text-tinta caret-tinta placeholder:text-tinta/70";

export function Botao({
	estilo = "principal",
	className = "",
	type = "button",
	...props
}: ComponentProps<"button"> & {
	estilo?: keyof typeof estilos;
}) {
	return (
		<button
			type={type}
			className={`${estilos[estilo]} ${className}`}
			{...props}
		/>
	);
}
