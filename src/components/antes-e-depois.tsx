import { useState } from "react";
import { enderecoDaFoto } from "../lib/texto";
import { IconeTrocar } from "./icones";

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
	const [antes, setAntes] = useState(false);
	const proporcao = largura / altura;
	const imagem = "absolute inset-0 size-full bg-tinta/40 object-cover";

	return (
		<div
			className="relative mx-auto w-full overflow-hidden rounded-canto"
			style={{ aspectRatio: proporcao, maxWidth: `${75 * proporcao}dvh` }}
		>
			{/* As duas já ficam carregadas, para a troca ser na hora. */}
			<img
				src={enderecoDaFoto(depoisId, "original")}
				alt={`${nome}, depois da mudança`}
				aria-hidden={antes}
				className={imagem}
			/>
			<img
				src={enderecoDaFoto(antesId, "original")}
				alt={`${nome}, antes da mudança`}
				aria-hidden={!antes}
				className={`${imagem} transition-opacity duration-200 ${antes ? "" : "opacity-0"}`}
			/>
			<output className="absolute top-3 left-3 rounded-canto bg-tinta/85 px-3 py-1 font-semibold">
				{antes ? "Antes" : "Depois"}
			</output>
			<button
				type="button"
				onClick={() => setAntes((atual) => !atual)}
				className="absolute right-3 bottom-3 inline-flex min-h-14 items-center gap-2.5 rounded-canto bg-linha px-4 text-xl font-semibold text-tinta transition-colors duration-150 hover:bg-linha-suave active:bg-linha-suave"
			>
				<IconeTrocar />
				{antes ? "Ver depois" : "Ver antes"}
			</button>
		</div>
	);
}
