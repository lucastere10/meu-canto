import { type ReactNode, useEffect, useRef, useState } from "react";
import { IconeAmpliar, IconeFechar } from "./icones";

const sumir = "opacity-0 focus-within:opacity-100 pointer-events-none";

// A foto sozinha, na tela inteira. O botão cobre a foto toda, dentro de uma
// moldura "relative": tocar em qualquer ponto dela também amplia.
export function Ampliar({
	nome,
	deitada,
	acao,
	children,
}: {
	nome: string;
	deitada: boolean;
	acao?: ReactNode;
	children: ReactNode;
}) {
	const dialogo = useRef<HTMLDialogElement>(null);
	const palco = useRef<HTMLDivElement>(null);
	const [soFoto, setSoFoto] = useState(false);

	// O voltar do celular e a tecla Esc saem da tela cheia sem avisar a janela.
	useEffect(() => {
		const conferir = () => {
			if (!document.fullscreenElement) dialogo.current?.close();
		};
		document.addEventListener("fullscreenchange", conferir);
		return () => document.removeEventListener("fullscreenchange", conferir);
	}, []);

	async function abrir() {
		setSoFoto(false);
		dialogo.current?.showModal();
		// Sem tela cheia, como no iPhone, a foto ocupa a janela do navegador.
		if (!document.fullscreenEnabled) return;
		try {
			await palco.current?.requestFullscreen({ navigationUI: "hide" });
		} catch {
			// Recusada pelo navegador: a foto continua ampliada na janela.
		}
	}

	return (
		<>
			<button
				type="button"
				onClick={abrir}
				aria-label={`Ampliar: ${nome}`}
				className="group absolute inset-0 cursor-zoom-in focus-visible:-outline-offset-3"
			>
				<span className="absolute top-0 right-0 inline-flex min-h-12 items-center gap-2 bg-tinta/75 px-3 font-semibold transition-colors duration-150 group-hover:bg-tinta">
					<IconeAmpliar />
					Ampliar
				</span>
			</button>
			<dialog
				ref={dialogo}
				aria-label={nome}
				onClose={() => {
					if (document.fullscreenElement) void document.exitFullscreen();
				}}
				className="m-0 h-dvh max-h-none w-dvw max-w-none overflow-hidden bg-tinta-funda text-linha"
			>
				<div ref={palco} className="relative size-full bg-tinta-funda">
					<div className={`absolute inset-0 ${deitada ? "foto-deitada" : ""}`}>
						{children}
						<button
							type="button"
							onClick={() => setSoFoto((atual) => !atual)}
							aria-label={soFoto ? "Mostrar os botões" : "Esconder os botões"}
							className="absolute inset-0 focus-visible:-outline-offset-3"
						/>
						<div
							className={`absolute top-0 right-0 transition-opacity duration-200 ${soFoto ? sumir : ""}`}
						>
							<button
								type="button"
								// biome-ignore lint/a11y/noAutofocus: sair precisa ser a primeira ação da janela
								autoFocus
								onClick={() => dialogo.current?.close()}
								className="inline-flex min-h-12 cursor-pointer items-center gap-2 bg-tinta/85 px-3.5 font-semibold transition-colors duration-150 hover:bg-tinta focus-visible:-outline-offset-3"
							>
								<IconeFechar />
								Fechar
							</button>
						</div>
						{acao && (
							<div
								className={`absolute right-0 bottom-0 transition-opacity duration-200 ${soFoto ? sumir : ""}`}
							>
								{acao}
							</div>
						)}
					</div>
				</div>
			</dialog>
		</>
	);
}
