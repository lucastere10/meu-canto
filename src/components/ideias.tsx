import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { type FormEvent, type ReactNode, useRef, useState } from "react";
import {
	consultaConversa,
	perguntarFn,
	repetirPerguntaFn,
	TAMANHO_DA_PERGUNTA,
} from "../lib/conversa";
import { juntarFala } from "../lib/ditado";
import { pedirGeracaoFn } from "../lib/geracoes";
import { MENSAGEM_DE_CONVERSA, MENSAGEM_DE_RECUSA } from "../lib/texto";
import { Botao, estiloOpcao, estilos } from "./botao";
import {
	AreaDeTexto,
	AvisosDoDitado,
	PainelDoDitado,
	useDitado,
} from "./ditado";
import { IconeMarcado, IconeMicrofone, IconeTrocar } from "./icones";
import { FaixaEmTrabalho } from "./tecido";

type Mensagem = Awaited<
	ReturnType<NonNullable<ReturnType<typeof consultaConversa>["queryFn"]>>
>["mensagens"][number];

// Ficam sempre à vista e no mesmo lugar, já perguntadas ou não.
const SUGESTOES = [
	{ nome: "Aconchego", pergunta: "Como deixar mais aconchegante?" },
	{ nome: "Cores", pergunta: "Que cores combinam aqui?" },
	{
		nome: "Gastar pouco",
		pergunta: "O que dá para melhorar sem gastar muito?",
	},
	{ nome: "Luz", pergunta: "Como melhorar a iluminação?" },
	{ nome: "Espaço", pergunta: "Como aproveitar melhor o espaço?" },
	{ nome: "Plantas", pergunta: "Que plantas ficariam bem aqui?" },
];

// Das perguntas da própria pessoa, as mais antigas começam recolhidas.
const PERGUNTAS_A_VISTA = 3;

// As ideias de uma foto: uma pergunta por vez, com as outras a um toque.
export function Ideias({
	fotoId,
	padrao,
	aoPedir,
}: {
	fotoId: string;
	padrao: number;
	aoPedir: (geracaoId: string) => unknown;
}) {
	const { data } = useSuspenseQuery(consultaConversa(fotoId));
	const { mensagens } = data;
	const queryClient = useQueryClient();
	const perguntar = useServerFn(perguntarFn);
	const [texto, setTexto] = useState("");
	const [abertaId, setAbertaId] = useState<string>();
	// A pergunta aparece na hora, antes de o servidor responder.
	const [enviando, setEnviando] = useState<string>();
	const [verTodas, setVerTodas] = useState(false);
	const [erro, setErro] = useState("");
	const painel = useRef<HTMLDivElement>(null);
	const resposta = useRef<HTMLElement>(null);
	const ditado = useDitado((fala) =>
		setTexto((atual) => juntarFala(atual, fala, TAMANHO_DA_PERGUNTA)),
	);

	const ocupado =
		enviando !== undefined ||
		mensagens.some(({ status }) => status === "pendente");
	const aberta =
		mensagens.find(({ id }) => id === abertaId) ?? mensagens.at(-1);
	const perguntaAberta = enviando ?? aberta?.pergunta;

	// A resposta mais recente de cada sugestão. O resto vem depois delas.
	const recentes = [...mensagens].reverse();
	const sugestoes = SUGESTOES.map((sugestao) => ({
		...sugestao,
		mensagem: recentes.find(({ pergunta }) => pergunta === sugestao.pergunta),
	}));
	const outras = recentes.filter((mensagem) =>
		sugestoes.every((sugestao) => sugestao.mensagem !== mensagem),
	);

	// No celular, a resposta nasce abaixo da dobra. A tela sobe só até o começo
	// dos assuntos, para eles continuarem à vista junto dela.
	const mostrarResposta = () =>
		requestAnimationFrame(() => {
			const topo = resposta.current?.getBoundingClientRect().top ?? 0;
			if (topo > window.innerHeight * 0.6) painel.current?.scrollIntoView();
		});

	function abrir(mensagem: Mensagem) {
		setAbertaId(mensagem.id);
		setErro("");
		mostrarResposta();
	}

	async function enviar(pergunta: string) {
		if (ocupado || !pergunta.trim()) return;
		const total = mensagens.length;
		setEnviando(pergunta.trim());
		setTexto("");
		setErro("");
		mostrarResposta();
		let recusa = "";
		try {
			const resultado = await perguntar({ data: { fotoId, pergunta } });
			if (!resultado.ok) recusa = MENSAGEM_DE_CONVERSA[resultado.motivo];
		} catch {
			recusa =
				"A pergunta não foi enviada. Confira a internet e tente de novo.";
		}
		const consulta = consultaConversa(fotoId);
		// Uma tentativa só: sem internet, o aviso precisa aparecer logo.
		await queryClient.fetchQuery({ ...consulta, staleTime: 0 }).catch(() => {});
		// A conexão pode cair depois de a pergunta chegar. Nesse caso ela já está
		// na lista, e pedir para enviar de novo a duplicaria.
		const agora = queryClient.getQueryData(consulta.queryKey);
		if (recusa && (agora?.mensagens.length ?? 0) <= total) {
			setErro(recusa);
			// Uma sugestão continua a um toque; o que foi escrito volta ao campo.
			if (SUGESTOES.every((sugestao) => sugestao.pergunta !== pergunta)) {
				setTexto(pergunta);
			}
		} else {
			// A mais nova é a última.
			setAbertaId(undefined);
		}
		setEnviando(undefined);
		mostrarResposta();
	}

	return (
		<div ref={painel} className="flex scroll-mt-4 flex-col gap-4">
			<fieldset className="flex flex-wrap gap-2">
				<legend className="mb-2.5 text-xl">Quer ideias sobre o quê?</legend>
				{sugestoes.map(({ nome, pergunta, mensagem }) => (
					<Pergunta
						key={nome}
						inteira={pergunta}
						escolhida={perguntaAberta === pergunta}
						respondida={mensagem?.status === "pronta"}
						disabled={ocupado}
						onClick={() => (mensagem ? abrir(mensagem) : enviar(pergunta))}
					>
						{nome}
					</Pergunta>
				))}
				{(verTodas ? outras : outras.slice(0, PERGUNTAS_A_VISTA)).map(
					(mensagem) => (
						<Pergunta
							key={mensagem.id}
							inteira={mensagem.pergunta}
							escolhida={!enviando && aberta === mensagem}
							respondida={mensagem.status === "pronta"}
							disabled={ocupado}
							onClick={() => abrir(mensagem)}
						>
							{mensagem.pergunta}
						</Pergunta>
					),
				)}
				{!verTodas && outras.length > PERGUNTAS_A_VISTA && (
					<button
						type="button"
						onClick={() => setVerTodas(true)}
						className={`${estilos.secundario} mx-0! min-h-12!`}
					>
						Ver mais {outras.length - PERGUNTAS_A_VISTA}
					</button>
				)}
			</fieldset>

			<form
				onSubmit={(evento: FormEvent) => {
					evento.preventDefault();
					void enviar(texto);
				}}
				className="flex flex-col gap-2"
			>
				<div className="flex flex-wrap items-end gap-3">
					<AreaDeTexto
						aria-label="Sua pergunta"
						placeholder="Ou pergunte do seu jeito"
						valor={texto}
						aoMudar={setTexto}
						maxLength={TAMANHO_DA_PERGUNTA}
						ditado={ditado}
						rows={1}
						className={`max-h-40 min-w-0 ${ditado.ativo ? "" : "flex-1"}`}
					/>
					{/* Um botão só: falar com o campo vazio, enviar com ele escrito. */}
					{ditado.ativo ? (
						<PainelDoDitado ditado={ditado} padrao={padrao} />
					) : texto.trim() ? (
						<Botao
							key="enviar"
							ref={ditado.foco}
							type="submit"
							disabled={ocupado}
							className="self-center!"
						>
							Perguntar
						</Botao>
					) : (
						<button
							key="falar"
							type="button"
							ref={ditado.foco}
							disabled={ocupado}
							onClick={ditado.comecar}
							className={`${estilos.secundario} self-center!`}
						>
							<IconeMicrofone />
							Falar
						</button>
					)}
				</div>
				<AvisosDoDitado ditado={ditado} temTexto={Boolean(texto.trim())} />
				<p role="alert" className="text-aviso empty:hidden">
					{erro}
				</p>
			</form>

			<section
				ref={resposta}
				aria-live="polite"
				aria-label="Ideias"
				className="flex flex-col gap-4 empty:hidden"
			>
				{perguntaAberta && (
					<h2 className="text-[1.625rem] break-words">{perguntaAberta}</h2>
				)}
				{enviando || aberta?.status === "pendente" ? (
					<div className="overflow-hidden bg-feltro">
						<FaixaEmTrabalho padrao={padrao} rotulo="Pensando na resposta" />
						<p className="px-3.5 py-3">Olhando a foto e pensando...</p>
					</div>
				) : aberta?.status === "erro" ? (
					<TentarDeNovo
						key={aberta.id}
						mensagemId={aberta.id}
						erro={aberta.erro ?? "falhou"}
					/>
				) : (
					aberta && (
						<>
							<p className="whitespace-pre-line">{aberta.resposta}</p>
							{aberta.ideias.length > 0 && (
								<EscolherIdeias
									key={aberta.id}
									ideias={aberta.ideias}
									fotoId={fotoId}
									aoPedir={aoPedir}
								/>
							)}
						</>
					)
				)}
			</section>
		</div>
	);
}

function Pergunta({
	inteira,
	escolhida,
	respondida,
	disabled,
	onClick,
	children,
}: {
	inteira: string;
	escolhida: boolean;
	respondida: boolean;
	disabled: boolean;
	onClick: () => void;
	children: ReactNode;
}) {
	return (
		<button
			type="button"
			title={inteira}
			aria-pressed={escolhida}
			disabled={disabled}
			onClick={onClick}
			className={`${estiloOpcao} inline-flex max-w-60 items-center gap-1.5 disabled:cursor-default ${disabled && !escolhida ? "opacity-60" : ""}`}
		>
			<span className="truncate">{children}</span>
			{respondida && (
				<svg
					viewBox="0 0 16 16"
					className="size-4 shrink-0"
					fill="none"
					stroke="currentColor"
					strokeWidth="2"
					role="img"
					aria-label="já respondida"
				>
					<path d="m3 8.5 3.2 3.2L13 4.5" />
				</svg>
			)}
		</button>
	);
}

function EscolherIdeias({
	ideias,
	fotoId,
	aoPedir,
}: {
	ideias: { titulo: string; pedido: string }[];
	fotoId: string;
	aoPedir: (geracaoId: string) => unknown;
}) {
	const queryClient = useQueryClient();
	const pedir = useServerFn(pedirGeracaoFn);
	const [marcadas, setMarcadas] = useState<ReadonlySet<number>>(new Set());
	const [ocupado, setOcupado] = useState(false);
	const [erro, setErro] = useState("");

	function alternar(posicao: number) {
		setErro("");
		setMarcadas((atuais) => {
			const novas = new Set(atuais);
			if (!novas.delete(posicao)) novas.add(posicao);
			return novas;
		});
	}

	async function verComoFica() {
		const escolhidas = ideias.filter((_, posicao) => marcadas.has(posicao));
		if (escolhidas.length === 0) {
			setErro("Marque pelo menos uma ideia.");
			return;
		}
		setOcupado(true);
		setErro("");
		try {
			const resultado = await pedir({
				data: {
					baseId: fotoId,
					pedido: escolhidas.map(({ pedido }) => pedido).join("\n"),
					resumo: escolhidas.map(({ titulo }) => titulo).join(" + "),
				},
			});
			if (!resultado.ok) {
				setErro(MENSAGEM_DE_RECUSA[resultado.motivo]);
				return;
			}
			await queryClient.invalidateQueries({ queryKey: ["fotos"] });
			void queryClient.invalidateQueries({ queryKey: ["ambientes"] });
			await aoPedir(resultado.geracaoId);
		} catch {
			setErro("O pedido não foi enviado. Confira a internet e tente de novo.");
		} finally {
			setOcupado(false);
		}
	}

	return (
		<fieldset className="flex flex-col gap-0.5">
			<legend className="mb-2.5 text-linha-suave">
				Marque as que quiser ver juntas na foto
			</legend>
			{ideias.map(({ titulo, pedido }, posicao) => (
				<label
					key={titulo}
					className="flex cursor-pointer items-start gap-3 bg-feltro p-3.5 not-has-checked:hover:bg-feltro-claro has-checked:bg-linha has-checked:text-tinta has-focus-visible:relative has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-mostarda"
				>
					<input
						type="checkbox"
						className="sr-only"
						checked={marcadas.has(posicao)}
						disabled={ocupado}
						onChange={() => alternar(posicao)}
					/>
					<IconeMarcado marcado={marcadas.has(posicao)} />
					<span className="min-w-0 break-words">
						<span className="block text-xl font-semibold">{titulo}</span>
						{pedido}
					</span>
				</label>
			))}
			<p role="alert" className="mt-2 text-aviso empty:hidden">
				{erro}
			</p>
			<Botao
				estilo="claro"
				disabled={ocupado}
				onClick={verComoFica}
				className="mt-3"
			>
				{ocupado ? "Enviando o pedido..." : "Ver como fica"}
			</Botao>
		</fieldset>
	);
}

function TentarDeNovo({
	mensagemId,
	erro,
}: {
	mensagemId: string;
	erro: keyof typeof MENSAGEM_DE_CONVERSA;
}) {
	const queryClient = useQueryClient();
	const repetir = useServerFn(repetirPerguntaFn);
	const [ocupado, setOcupado] = useState(false);
	const [recusa, setRecusa] = useState("");

	async function tentar() {
		setOcupado(true);
		setRecusa("");
		try {
			const resultado = await repetir({ data: { mensagemId } });
			if (!resultado.ok) setRecusa(MENSAGEM_DE_CONVERSA[resultado.motivo]);
			await queryClient.invalidateQueries({ queryKey: ["conversas"] });
		} catch {
			setRecusa("Não deu certo. Confira a internet e tente de novo.");
		} finally {
			setOcupado(false);
		}
	}

	return (
		<div role="alert" className="flex flex-col items-start gap-2">
			<p className="text-aviso">{recusa || MENSAGEM_DE_CONVERSA[erro]}</p>
			{erro !== "recusado" && (
				<button
					type="button"
					disabled={ocupado}
					onClick={tentar}
					className={estilos.secundario}
				>
					<IconeTrocar />
					{ocupado ? "Um instante..." : "Tentar de novo"}
				</button>
			)}
		</div>
	);
}
