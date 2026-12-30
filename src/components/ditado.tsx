import { useServerFn } from "@tanstack/react-start";
import { type ComponentProps, useEffect, useRef, useState } from "react";
import { criarAoVivo } from "../lib/ao-vivo";
import { abrirDitadoFn, ditarFn, embalarFala, juntarFala } from "../lib/ditado";
import {
	DURACAO_MAXIMA_MS,
	type Gravacao,
	gravar,
	SemMicrofone,
} from "../lib/gravador";
import { mensagemDe, relatar } from "../lib/telemetria";
import { MENSAGEM_DE_DITADO } from "../lib/texto";
import { Botao, estiloCampo, estiloLink, estiloOpcao } from "./botao";
import { IconeMicrofone } from "./icones";
import { FaixaDeVoz, FaixaEmTrabalho } from "./tecido";

type Estado = "parado" | "abrindo" | "ouvindo" | "escrevendo";

// Falar em vez de escrever: o que a pessoa diz aparece no campo enquanto ela
// fala, e ela confere e muda antes de enviar.
export function useDitado(aoOuvir: (fala: string) => void) {
	const abrir = useServerFn(abrirDitadoFn);
	const transcrever = useServerFn(ditarFn);
	const [estado, setEstado] = useState<Estado>("parado");
	const [erro, setErro] = useState<keyof typeof MENSAGEM_DE_DITADO>();
	const [conferir, setConferir] = useState(false);
	const [gravacao, setGravacao] = useState<Gravacao>();
	// O que já foi entendido, ainda sujeito a mudança.
	const [parcial, setParcial] = useState("");
	// A fala fica guardada até virar texto, para ninguém precisar repetir.
	const pendente = useRef<Blob>(undefined);
	// Muda a cada ditado. Um ditado cancelado percebe que não é mais o atual.
	const vez = useRef(0);
	const desligar = useRef(() => {});
	const foco = useRef<HTMLButtonElement>(null);

	// Sair da tela no meio desliga o microfone.
	useEffect(
		() => () => {
			vez.current++;
			desligar.current();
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
		desligar.current();
		setParcial("");
		setErro(motivo);
		setEstado("parado");
	}

	function concluir(texto: string) {
		pendente.current = undefined;
		aoOuvir(texto);
		setConferir(true);
		terminar();
	}

	// O caminho de reserva: manda a gravação inteira de uma vez.
	async function escrever(fala: Blob, minha: number) {
		setEstado("escrevendo");
		setErro(undefined);
		try {
			const resultado = await transcrever({ data: embalarFala(fala) });
			if (vez.current !== minha) return;
			if (resultado.ok) concluir(resultado.texto);
			else terminar(resultado.motivo);
		} catch {
			if (vez.current === minha) terminar("falhou");
		}
	}

	async function comecar() {
		const minha = ++vez.current;
		const atual = () => vez.current === minha;
		pendente.current = undefined;
		setConferir(false);
		setErro(undefined);
		setEstado("abrindo");

		const aoVivo = criarAoVivo((texto) => {
			if (atual()) setParcial(texto);
		});
		let nova: Gravacao;
		try {
			nova = await gravar(aoVivo.enviar);
		} catch (motivo) {
			if (!atual()) return;
			return terminar(
				motivo instanceof SemMicrofone ? motivo.motivo : "falhou",
			);
		}
		if (!atual()) return nova.parar();
		desligar.current = () => {
			nova.parar();
			aoVivo.fechar();
		};
		setGravacao(nova);
		setEstado("ouvindo");

		// Ela já pode falar enquanto a conexão abre.
		abrir()
			.then((resultado) => {
				if (!atual()) return;
				if (resultado.ok) aoVivo.conectar(resultado.acesso);
				else if (resultado.motivo === "falhou") aoVivo.fechar("sem acesso");
				else {
					vez.current++;
					terminar(resultado.motivo);
				}
			})
			.catch((motivo) => aoVivo.fechar(mensagemDe(motivo)));

		const fala = await nova.fala;
		if (!atual()) return;
		if (!fala) return terminar("nada");
		pendente.current = fala;
		setEstado("escrevendo");
		const ms = Math.round(performance.now() - nova.inicio);
		try {
			const texto = await aoVivo.terminar();
			if (!atual()) return;
			relatar("ditado.concluido", { etapa: "ao_vivo", ms });
			if (texto) concluir(texto);
			else terminar("nada");
		} catch (motivo) {
			if (!atual()) return;
			relatar("ditado.falhou", {
				etapa: "ao_vivo",
				ms,
				mensagem: mensagemDe(motivo),
			});
			await escrever(fala, minha);
		}
	}

	return {
		estado,
		ativo: estado !== "parado",
		erro,
		conferir,
		gravacao,
		parcial,
		foco,
		comecar,

		cancelar() {
			vez.current++;
			pendente.current = undefined;
			terminar();
		},

		tentarDeNovo() {
			if (pendente.current) void escrever(pendente.current, ++vez.current);
		},
	};
}

type Ditado = ReturnType<typeof useDitado>;

// Campo de texto em que a fala aparece enquanto é dita.
export function AreaDeTexto({
	valor,
	aoMudar,
	maxLength,
	ditado,
	placeholder,
	className = "",
	...props
}: Omit<ComponentProps<"textarea">, "value" | "onChange" | "maxLength"> & {
	valor: string;
	aoMudar: (valor: string) => void;
	maxLength: number;
	ditado: Ditado;
}) {
	const area = useRef<HTMLTextAreaElement>(null);
	const mostrado = ditado.parcial
		? juntarFala(valor, ditado.parcial, maxLength)
		: valor;

	// Acompanha as últimas palavras quando o texto passa da altura do campo.
	useEffect(() => {
		if (ditado.parcial) area.current?.scrollTo(0, area.current.scrollHeight);
	}, [ditado.parcial]);

	return (
		<textarea
			ref={area}
			value={mostrado}
			readOnly={ditado.ativo}
			placeholder={
				ditado.ativo ? "O que você disser aparece aqui" : placeholder
			}
			onChange={(evento) => aoMudar(evento.target.value)}
			maxLength={maxLength}
			autoCapitalize="sentences"
			className={`${estiloCampo} field-sizing-content resize-none py-3.5 leading-normal ${className}`}
			{...props}
		/>
	);
}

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
