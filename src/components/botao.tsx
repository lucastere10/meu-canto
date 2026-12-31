import type { ComponentProps } from "react";

// O retalho é da ação principal, do tamanho do texto, e não da tela. O corte
// das pontas está em styles.css.
const retalho =
	"retalho inline-flex min-h-13 cursor-pointer items-center justify-center gap-2.5 self-start px-7 text-center font-bold text-tinta disabled:cursor-default disabled:opacity-60";

// Todo o resto é um ícone com o nome, sem caixa.
const acao =
	"-mx-2 inline-flex min-h-13 min-w-0 cursor-pointer items-center gap-2 self-start px-2 text-left font-semibold transition-colors duration-150 hover:bg-feltro-claro/60 active:bg-feltro-claro/60 disabled:cursor-default disabled:opacity-60";

export const estilos = {
	principal: `${retalho} [--pano:var(--color-mostarda)] hover:[--pano:var(--color-mostarda-clara)] active:[--pano:var(--color-mostarda-clara)]`,
	// Para uma segunda ação de peso, quando a tela já tem uma em mostarda.
	claro: `${retalho} [--pano:var(--color-linha)] hover:[--pano:var(--color-linha-suave)] active:[--pano:var(--color-linha-suave)]`,
	secundario: acao,
	excluir: `${acao} text-aviso`,
};

// Encostado no canto de uma foto, com a ponta de dentro picotada.
export const estiloNaFoto =
	"retalho retalho-na-borda inline-flex min-h-12 cursor-pointer items-center gap-2.5 pr-4 pl-6 font-semibold text-tinta [--pano:var(--color-linha)] hover:[--pano:var(--color-linha-suave)] active:[--pano:var(--color-linha-suave)]";

// Só na página pública, em menu e rodapé, onde a posição já diz que é um link.
export const estiloMenu =
	"inline-flex min-h-12 items-center font-semibold underline decoration-transparent decoration-2 underline-offset-[6px] transition-colors duration-150 hover:decoration-mostarda";

// Amostras de feltro, para escolher uma.
export const estiloOpcao =
	"retalho min-h-12 cursor-pointer px-5 py-2 text-left font-semibold [--pano:var(--color-feltro)] hover:[--pano:var(--color-feltro-claro)] aria-pressed:text-tinta aria-pressed:[--pano:var(--color-linha)]";

export const estiloCampo =
	"min-h-14 w-full border-2 border-transparent bg-linha px-4 text-xl text-tinta caret-tinta placeholder:text-tinta/70";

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
