import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { type ReactNode, useEffect, useState } from "react";
import { consultaFoto, marcarFavoritaFn } from "../lib/geracoes";
import { enderecoDaFoto, nomeDoArquivo } from "../lib/texto";
import { estilos } from "./botao";
import {
	IconeBaixar,
	IconeCompartilhar,
	IconeCoracao,
	IconeEstilo,
} from "./icones";

export function AcoesDaVersao({
	fotoId,
	versaoId,
	favorita,
	ambiente,
	children,
}: {
	fotoId: string;
	versaoId: string;
	favorita: boolean;
	ambiente: string;
	children?: ReactNode;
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
		const { queryKey } = consultaFoto(fotoId);
		const trocar = (valor: boolean) =>
			queryClient.setQueryData(
				queryKey,
				(foto) =>
					foto && {
						...foto,
						geracoes: foto.geracoes.map((geracao) => ({
							...geracao,
							versoes: geracao.versoes.map((versao) =>
								versao.id === versaoId
									? { ...versao, favorita: valor }
									: versao,
							),
						})),
					},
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
			<div className="flex flex-wrap gap-x-5">
				<button
					type="button"
					aria-pressed={favorita}
					onClick={favoritar}
					className={estilos.secundario}
				>
					<IconeCoracao cheio={favorita} />
					{favorita ? "Favorita" : "Favoritar"}
				</button>
				{podeCompartilhar && (
					<button
						type="button"
						onClick={compartilhar}
						className={estilos.secundario}
					>
						<IconeCompartilhar />
						Compartilhar
					</button>
				)}
				<a href={endereco} download={arquivo} className={estilos.secundario}>
					<IconeBaixar />
					Baixar
				</a>
				<Link
					to="/app/estilos/novo"
					search={{ versao: versaoId }}
					className={estilos.secundario}
				>
					<IconeEstilo />
					Guardar estilo
				</Link>
				{children}
			</div>
			<p role="alert" className="mt-3 text-aviso empty:hidden">
				{erro}
			</p>
		</div>
	);
}
