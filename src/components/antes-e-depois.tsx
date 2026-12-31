import { useState } from "react";
import { enderecoDaFoto } from "../lib/texto";
import { Ampliar } from "./ampliar";
import { estiloNaFoto } from "./botao";
import { IconeTrocar } from "./icones";

// Ocupa a moldura de quem o usa, que é "relative" e tem a proporção da foto.
export function AntesEDepois({
	antesId,
	depoisId,
	deitada,
	nome,
	recemChegada,
}: {
	antesId: string;
	depoisId: string;
	deitada: boolean;
	nome: string;
	recemChegada: boolean;
}) {
	const [antes, setAntes] = useState(false);
	const [carregada, setCarregada] = useState(false);

	// As duas já ficam carregadas, para a troca ser na hora.
	const fotos = (encaixe: string, revelar = "") => (
		<>
			<img
				src={enderecoDaFoto(antesId, "original")}
				alt={`${nome}, antes da mudança`}
				aria-hidden={!antes}
				className={`absolute inset-0 size-full ${encaixe}`}
			/>
			<img
				// Vinda do cache, ela pode terminar antes de a tela estar pronta para ouvir.
				ref={(imagem) => {
					if (imagem?.complete) setCarregada(true);
				}}
				onLoad={() => setCarregada(true)}
				src={enderecoDaFoto(depoisId, "original")}
				alt={`${nome}, depois da mudança`}
				aria-hidden={antes}
				className={`absolute inset-0 size-full transition-opacity duration-200 ${encaixe} ${antes || !carregada ? "opacity-0" : revelar}`}
			/>
		</>
	);

	const trocar = (
		<button
			type="button"
			onClick={() => setAntes((atual) => !atual)}
			className={estiloNaFoto}
		>
			<IconeTrocar />
			{antes ? "Ver depois" : "Ver antes"}
		</button>
	);

	return (
		<>
			{fotos("object-cover", recemChegada ? "vestindo" : "")}
			<Ampliar nome={`${nome}, antes e depois`} deitada={deitada} acao={trocar}>
				{fotos("object-contain")}
			</Ampliar>
			{/* A versão dispensa etiqueta; quem precisa dela é a foto de antes. */}
			<output className="pointer-events-none absolute top-0 left-0 flex min-h-12 items-center bg-tinta/75 px-3.5 font-semibold empty:hidden">
				{antes && "Antes"}
			</output>
			<div className="absolute right-0 bottom-0">{trocar}</div>
		</>
	);
}
