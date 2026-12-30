import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { consultaVersao, marcarFavoritaFn } from "../lib/geracoes";
import { enderecoDaFoto, nomeDoArquivo } from "../lib/texto";
import { estiloLink } from "./botao";
import {
	IconeBaixar,
	IconeCompartilhar,
	IconeCoracao,
	IconeEstilo,
} from "./icones";

const estilo =
	"flex min-h-16 flex-1 flex-col items-center justify-center gap-1 rounded-canto bg-feltro px-2 py-2 text-[1.0625rem] font-semibold transition-colors duration-150 hover:bg-feltro-claro active:bg-feltro-claro disabled:opacity-60";

export function AcoesDaVersao({
	versaoId,
	favorita,
	ambiente,
}: {
	versaoId: string;
	favorita: boolean;
	ambiente: string;
}) {
	const queryClient = useQueryClient();
	const marcar = useServerFn(marcarFavoritaFn);
	const [podeCompartilhar, setPodeCompartilhar] = useState(false);
	const [erro, setErro] = useState("");
	const endereco = enderecoDaFoto(versaoId, "original");
	const arquivo = nomeDoArquivo(ambiente);

	// O navegador só permite compartilhar arquivos em endereços com HTTPS.
	useEffect(() => {
		const teste = new File([""], "foto.jpg", { type: "image/jpeg" });
		setPodeCompartilhar(Boolean(navigator.canShare?.({ files: [teste] })));
	}, []);

	async function favoritar() {
		const { queryKey } = consultaVersao(versaoId);
		const trocar = (valor: boolean) =>
			queryClient.setQueryData(
				queryKey,
				(versao) => versao && { ...versao, favorita: valor },
			);
		setErro("");
		// Muda na hora e volta atrás se o servidor não confirmar.
		trocar(!favorita);
		try {
			await marcar({ data: { versaoId, favorita: !favorita } });
			void queryClient.invalidateQueries({ queryKey: ["fotos"] });
			void queryClient.invalidateQueries({ queryKey: ["ambientes"] });
		} catch {
			trocar(favorita);
			setErro("Não foi possível guardar. Confira a internet e tente de novo.");
		}
	}

	async function compartilhar() {
		setErro("");
		try {
			const conteudo = await (await fetch(endereco)).blob();
			await navigator.share({
				files: [new File([conteudo], arquivo, { type: "image/jpeg" })],
			});
		} catch (motivo) {
			// Fechar a janela de compartilhar também chega aqui.
			if ((motivo as Error).name === "AbortError") return;
			setErro("Não foi possível compartilhar. Tente baixar a imagem.");
		}
	}

	return (
		<div>
			<div className="grid auto-cols-fr grid-flow-col gap-2.5">
				<button
					type="button"
					aria-pressed={favorita}
					onClick={favoritar}
					className={estilo}
				>
					<IconeCoracao cheio={favorita} />
					{favorita ? "Favorita" : "Favoritar"}
				</button>
				{podeCompartilhar && (
					<button type="button" onClick={compartilhar} className={estilo}>
						<IconeCompartilhar />
						Compartilhar
					</button>
				)}
				<a href={endereco} download={arquivo} className={estilo}>
					<IconeBaixar />
					Baixar
				</a>
			</div>
			<Link
				to="/app/estilos/novo"
				search={{ versao: versaoId }}
				className={`${estiloLink} mt-3`}
			>
				<IconeEstilo />
				Guardar este estilo para usar de novo
			</Link>
			<p role="alert" className="mt-3 text-aviso empty:hidden">
				{erro}
			</p>
		</div>
	);
}
