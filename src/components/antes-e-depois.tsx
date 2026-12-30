import { useState } from "react";
import { enderecoDaFoto } from "../lib/texto";

const etiqueta =
	"pointer-events-none absolute bottom-3 rounded-canto bg-tinta/85 px-3 py-1 font-semibold text-linha transition-opacity duration-150";

export function AntesEDepois({
	antesId,
	depoisId,
	largura,
	altura,
	nome,
}: {
	antesId: string;
	depoisId: string;
	largura: number;
	altura: number;
	nome: string;
}) {
	const [posicao, setPosicao] = useState(50);
	const proporcao = largura / altura;
	const imagem =
		"pointer-events-none absolute inset-0 size-full bg-tinta/40 object-cover";

	return (
		<div
			className="relative mx-auto w-full overflow-hidden rounded-canto select-none has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-mostarda"
			style={{ aspectRatio: proporcao, maxWidth: `${75 * proporcao}dvh` }}
		>
			<img
				src={enderecoDaFoto(depoisId, "original")}
				alt={`${nome}, depois da mudança`}
				className={imagem}
			/>
			<img
				src={enderecoDaFoto(antesId, "original")}
				alt={`${nome}, antes da mudança`}
				className={imagem}
				style={{ clipPath: `inset(0 ${100 - posicao}% 0 0)` }}
			/>
			<span
				className={`${etiqueta} left-3 ${posicao < 25 ? "opacity-0" : ""}`}
				aria-hidden="true"
			>
				Antes
			</span>
			<span
				className={`${etiqueta} right-3 ${posicao > 75 ? "opacity-0" : ""}`}
				aria-hidden="true"
			>
				Depois
			</span>
			<div
				aria-hidden="true"
				className="pointer-events-none absolute inset-y-0 w-1 -translate-x-1/2 bg-linha"
				style={{ left: `${posicao}%` }}
			>
				<span className="absolute top-1/2 left-1/2 flex size-14 -translate-1/2 items-center justify-center rounded-full bg-linha text-tinta">
					<svg
						viewBox="0 0 24 24"
						className="size-8"
						fill="none"
						stroke="currentColor"
						strokeWidth="2"
						strokeLinecap="round"
						strokeLinejoin="round"
						aria-hidden="true"
					>
						<path d="m8 7-5 5 5 5M16 7l5 5-5 5" />
					</svg>
				</span>
			</div>
			{/* Um controle nativo por cima: funciona com dedo, mouse e teclado. */}
			<input
				type="range"
				min={0}
				max={100}
				value={posicao}
				onChange={(evento) => setPosicao(Number(evento.target.value))}
				aria-label="Comparar antes e depois"
				aria-valuetext={`${posicao}% da foto antiga à mostra`}
				className="absolute inset-0 size-full cursor-ew-resize touch-pan-y opacity-0"
			/>
		</div>
	);
}
