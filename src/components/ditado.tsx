import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { ditarFn, embalarFala } from "../lib/ditado";
import {
	DURACAO_MAXIMA_MS,
	type Gravacao,
	gravar,
	SemMicrofone,
} from "../lib/gravador";
import { MENSAGEM_DE_DITADO } from "../lib/texto";
import { Botao, estiloLink, estiloOpcao } from "./botao";
import { IconeMicrofone } from "./icones";
import { FaixaDeVoz, FaixaEmTrabalho } from "./tecido";

type Estado = "parado" | "abrindo" | "ouvindo" | "escrevendo";

// Falar em vez de escrever: o que a pessoa diz vira texto no campo, e ela
// confere e muda antes de enviar.
export function useDitado(aoOuvir: (fala: string) => void) {
	const transcrever = useServerFn(ditarFn);
	const [estado, setEstado] = useState<Estado>("parado");
	const [erro, setErro] = useState<keyof typeof MENSAGEM_DE_DITADO>();
	const [conferir, setConferir] = useState(false);
	const [gravacao, setGravacao] = useState<Gravacao>();
	// A fala fica guardada até virar texto, para ninguém precisar repetir.
	const pendente = useRef<Blob>(undefined);
	// Muda a cada ditado. Um ditado cancelado percebe que não é mais o atual.
	const vez = useRef(0);
	const foco = useRef<HTMLButtonElement>(null);

	// Sair da tela no meio desliga o microfone.
	const aberta = useRef<Gravacao>(undefined);
	useEffect(
		() => () => {
			vez.current++;
			aberta.current?.parar();
		},
		[],
	);

	// Os botões trocam de lugar com o painel, e o foco se perderia no caminho.
	useEffect(() => {
		if (estado !== "parado" || conferir || erro) {
			if (document.activeElement === document.body) {
				foco.current?.focus({ preventScroll: true });
			}
		}
	}, [estado, conferir, erro]);

	function terminar(motivo?: keyof typeof MENSAGEM_DE_DITADO) {
		setErro(motivo);
		setEstado("parado");
	}

	async function escrever(fala: Blob, minha: number) {
		setEstado("escrevendo");
		setErro(undefined);
		pendente.current = fala;
		try {
			const resultado = await transcrever({ data: embalarFala(fala) });
			if (vez.current !== minha) return;
			if (!resultado.ok) return terminar(resultado.motivo);
			pendente.current = undefined;
			aoOuvir(resultado.texto);
			setConferir(true);
			terminar();
		} catch {
			if (vez.current === minha) terminar("falhou");
		}
	}

	return {
		estado,
		ativo: estado !== "parado",
		erro,
		conferir,
		gravacao,
		foco,

		async comecar() {
			const minha = ++vez.current;
			pendente.current = undefined;
			setConferir(false);
			setErro(undefined);
			setEstado("abrindo");
			try {
				const nova = await gravar();
				if (vez.current !== minha) return nova.parar();
				aberta.current = nova;
				setGravacao(nova);
				setEstado("ouvindo");
				const fala = await nova.fala;
				if (vez.current !== minha) return;
				if (fala) await escrever(fala, minha);
				else terminar("nada");
			} catch (motivo) {
				if (vez.current !== minha) return;
				terminar(motivo instanceof SemMicrofone ? motivo.motivo : "falhou");
			}
		},

		cancelar() {
			vez.current++;
			pendente.current = undefined;
			gravacao?.parar();
			terminar();
		},

		tentarDeNovo() {
			if (pendente.current) void escrever(pendente.current, ++vez.current);
		},
	};
}

type Ditado = ReturnType<typeof useDitado>;

export function BotaoDeDitar({
	ditado,
	temTexto,
}: {
	ditado: Ditado;
	temTexto: boolean;
}) {
	return (
		<button
			ref={ditado.foco}
			type="button"
			onClick={ditado.comecar}
			className={`${estiloOpcao} inline-flex items-center gap-2.5 self-start`}
		>
			<IconeMicrofone />
			{temTexto ? "Falar mais um pouco" : "Falar em vez de escrever"}
		</button>
	);
}

export function PainelDoDitado({
	ditado,
	padrao = 0,
}: {
	ditado: Ditado;
	padrao?: number;
}) {
	const { estado, gravacao, foco } = ditado;
	return (
		<div className="w-full overflow-hidden rounded-canto bg-feltro">
			{estado === "escrevendo" ? (
				<FaixaEmTrabalho padrao={padrao} rotulo="Escrevendo o que você disse" />
			) : (
				<Volume
					gravacao={estado === "ouvindo" ? gravacao : undefined}
					padrao={padrao}
				/>
			)}
			<div className="flex flex-col gap-3 px-3.5 py-3">
				<output className="text-xl">
					{estado === "abrindo" && "Abrindo o microfone..."}
					{estado === "ouvindo" && "Ouvindo. Pode falar."}
					{estado === "escrevendo" && "Escrevendo o que você disse..."}
				</output>
				<div className="flex gap-3">
					{/* A chave devolve o foco ao botão certo quando a etapa muda. */}
					<Botao
						key={estado}
						ref={estado === "ouvindo" ? undefined : foco}
						estilo="secundario"
						onClick={ditado.cancelar}
						className="flex-1"
					>
						Cancelar
					</Botao>
					{estado === "ouvindo" && (
						<Botao
							key="terminei"
							ref={foco}
							onClick={gravacao?.parar}
							className="flex-1"
						>
							Terminei
						</Botao>
					)}
				</div>
			</div>
		</div>
	);
}

// Mostra que a voz está chegando e quanto tempo ainda resta.
function Volume({
	gravacao,
	padrao,
}: {
	gravacao: Gravacao | undefined;
	padrao: number;
}) {
	const [agora, setAgora] = useState({ nivel: 0, restam: 60 });
	useEffect(() => {
		if (!gravacao) return;
		const relogio = setInterval(() => {
			const passou = performance.now() - gravacao.inicio;
			setAgora({
				nivel: Math.min(1, Math.sqrt(gravacao.nivel()) * 1.2),
				restam: Math.max(0, Math.ceil((DURACAO_MAXIMA_MS - passou) / 1000)),
			});
		}, 100);
		return () => clearInterval(relogio);
	}, [gravacao]);
	return (
		<div className="relative">
			<FaixaDeVoz padrao={padrao} nivel={gravacao ? agora.nivel : 0} />
			{agora.restam <= 15 && (
				<p className="absolute inset-y-0 right-0 bg-tinta/85 px-3 py-1 font-semibold">
					Restam {agora.restam} s
				</p>
			)}
		</div>
	);
}

export function AvisosDoDitado({
	ditado,
	temTexto,
	className = "",
}: {
	ditado: Ditado;
	temTexto: boolean;
	className?: string;
}) {
	const { erro, conferir } = ditado;
	return (
		<>
			<output className={`empty:hidden ${className}`}>
				{conferir &&
					temTexto &&
					"Confira o texto. Você pode mudar o que quiser."}
			</output>
			<div
				role="alert"
				className={`flex flex-col items-start empty:hidden ${className}`}
			>
				{erro && <p className="text-aviso">{MENSAGEM_DE_DITADO[erro]}</p>}
				{erro === "falhou" && (
					<button
						type="button"
						onClick={ditado.tentarDeNovo}
						className={estiloLink}
					>
						Tentar de novo
					</button>
				)}
			</div>
		</>
	);
}
