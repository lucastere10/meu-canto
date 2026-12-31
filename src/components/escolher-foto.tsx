import { useQueryClient } from "@tanstack/react-query";
import type { ChangeEvent } from "react";
import { adicionarFotos } from "../lib/envios";
import { estilos } from "./botao";
import { IconeCamera, IconeGaleria } from "./icones";

export function EscolherFoto({ ambienteId }: { ambienteId: string }) {
	const queryClient = useQueryClient();

	function escolher(evento: ChangeEvent<HTMLInputElement>) {
		adicionarFotos(queryClient, ambienteId, [...(evento.target.files ?? [])]);
		// Permite escolher o mesmo arquivo outra vez.
		evento.target.value = "";
	}

	const rotulo =
		"has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-mostarda";

	return (
		<>
			<label className={`${estilos.principal} ${rotulo}`}>
				<IconeCamera />
				Tirar foto
				<input
					type="file"
					accept="image/*"
					capture="environment"
					onChange={escolher}
					className="sr-only"
				/>
			</label>
			<label className={`${estilos.secundario} ${rotulo}`}>
				<IconeGaleria />
				Galeria
				<input
					type="file"
					accept="image/*"
					multiple
					onChange={escolher}
					className="sr-only"
				/>
			</label>
		</>
	);
}
