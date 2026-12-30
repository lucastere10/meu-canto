import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { z } from "zod";
import {
	Botao,
	estiloCampo,
	estiloLink,
	estiloOpcao,
} from "../../../components/botao";
import {
	AvisosDoDitado,
	PainelDoDitado,
	useDitado,
} from "../../../components/ditado";
import { IconeMarcado, IconeMicrofone } from "../../../components/icones";
import { FaixaEmTrabalho } from "../../../components/tecido";
import { Tela, Voltar } from "../../../components/tela";
import {
	consultaConversa,
	perguntarFn,
	repetirPerguntaFn,
	TAMANHO_DA_PERGUNTA,
} from "../../../lib/conversa";
import { juntarFala } from "../../../lib/ditado";
import { pedirGeracaoFn } from "../../../lib/geracoes";
import {
	enderecoDaFoto,
	escreverData,
	MENSAGEM_DE_CONVERSA,
	MENSAGEM_DE_RECUSA,
} from "../../../lib/texto";

export const Route = createFileRoute("/app/ambientes/$ambienteId/conversa")({
	validateSearch: z.object({ foto: z.uuid().optional().catch(undefined) }),
	loader: ({ context, params }) =>
		context.queryClient.fetchQuery(consultaConversa(params.ambienteId)),
	head: () => ({ meta: [{ title: "Ideias | Meu Canto" }] }),
	component: Conversa,
});

type Mensagem = Awaited<
	ReturnType<NonNullable<ReturnType<typeof consultaConversa>["queryFn"]>>
>["mensagens"][number];

const COMECOS = [
	"Como deixar mais aconchegante?",
	"O que dá para melhorar sem gastar muito?",
	"Que cores combinam aqui?",
];

function Conversa() {
	const { ambienteId } = Route.useParams();
	const { foto: fotoPedida } = Route.useSearch();
	const { data } = useSuspenseQuery(consultaConversa(ambienteId));
	const queryClient = useQueryClient();
	const navigate = useNavigate({ from: Route.fullPath });
	const perguntar = useServerFn(perguntarFn);
	const { ambiente, fotos, mensagens } = data;
	const foto = fotos.find(({ id }) => id === fotoPedida) ?? fotos[0];

	const [texto, setTexto] = useState("");
	// A pergunta aparece na hora, antes de o servidor responder.
	const [enviando, setEnviando] = useState<{
		pergunta: string;
		total: number;
	}>();
	const [erro, setErro] = useState("");
	const ditado = useDitado((fala) =>
		setTexto((atual) => juntarFala(atual, fala, TAMANHO_DA_PERGUNTA)),
	);
	const fim = useRef<HTMLLIElement>(null);
	const ocupado =
		enviando !== undefined ||
		mensagens.some(({ status }) => status === "pendente");

	// Leva até a última pergunta, ao abrir e a cada novidade.
	const novidade = `${mensagens.length}-${mensagens.at(-1)?.status}-${enviando?.pergunta}`;
	useEffect(() => {
		if (novidade) fim.current?.scrollIntoView();
	}, [novidade]);

	async function enviar(pergunta: string) {
		if (ocupado || !foto || !pergunta.trim()) return;
		const total = mensagens.length;
		setEnviando({ pergunta: pergunta.trim(), total });
		setTexto("");
		setErro("");
		let recusa = "";
		try {
			const resultado = await perguntar({
				data: { fotoId: foto.id, pergunta },
			});
			if (!resultado.ok) recusa = MENSAGEM_DE_CONVERSA[resultado.motivo];
		} catch {
			recusa =
				"A pergunta não foi enviada. Confira a internet e tente de novo.";
		}
		const consulta = consultaConversa(ambienteId);
		// Uma tentativa só: sem internet, o aviso precisa aparecer logo.
		await queryClient.fetchQuery({ ...consulta, staleTime: 0 }).catch(() => {});
		// A conexão pode cair depois de a pergunta chegar. Nesse caso ela já está
		// na lista, e pedir para enviar de novo a duplicaria.
		const agora = queryClient.getQueryData(consulta.queryKey);
		if (recusa && (agora?.mensagens.length ?? 0) <= total) {
			setErro(recusa);
			setTexto(pergunta);
		}
		setEnviando(undefined);
	}

	const voltar = (
		<Voltar to="/app/ambientes/$ambienteId" params={{ ambienteId }}>
			{ambiente.nome}
		</Voltar>
	);

	if (!foto) {
		return (
			<Tela estreita topo={voltar}>
				<h1 className="mt-3 mb-4 text-[2.125rem]">Ideias</h1>
				<p className="text-xl">
					Para dar ideias, é preciso ver o ambiente. Tire uma foto dele
					primeiro.
				</p>
			</Tela>
		);
	}

	return (
		<Tela
			estreita
			topo={voltar}
			acoes={
				<form
					className="w-full"
					onSubmit={(evento: FormEvent) => {
						evento.preventDefault();
						void enviar(texto);
					}}
				>
					<p role="alert" className="pb-2 text-aviso empty:hidden">
						{erro}
					</p>
					<AvisosDoDitado
						ditado={ditado}
						temTexto={Boolean(texto.trim())}
						className="pb-2"
					/>
					{ditado.ativo ? (
						<PainelDoDitado ditado={ditado} padrao={ambiente.padrao} />
					) : (
						<div className="flex items-end gap-3">
							<textarea
								aria-label="Sua pergunta"
								placeholder="Escreva ou fale"
								value={texto}
								onChange={(evento) => setTexto(evento.target.value)}
								maxLength={TAMANHO_DA_PERGUNTA}
								rows={1}
								autoCapitalize="sentences"
								className={`${estiloCampo} field-sizing-content max-h-40 min-w-0 flex-1 resize-none py-3.5 leading-normal`}
							/>
							{/* Um botão só: falar com o campo vazio, enviar com ele escrito. */}
							{texto.trim() ? (
								<Botao
									key="enviar"
									ref={ditado.foco}
									type="submit"
									disabled={ocupado}
								>
									Enviar
								</Botao>
							) : (
								<Botao
									key="falar"
									ref={ditado.foco}
									disabled={ocupado}
									onClick={ditado.comecar}
								>
									<IconeMicrofone />
									Falar
								</Botao>
							)}
						</div>
					)}
				</form>
			}
		>
			<h1 className="mt-3 mb-4 text-[2.125rem]">Ideias</h1>

			<fieldset className="mb-6">
				<legend className="mb-2.5 text-linha-suave">
					{fotos.length > 1 ? "Sobre qual foto?" : "Falando desta foto"}
				</legend>
				<div className="flex gap-2.5 overflow-x-auto p-1">
					{fotos.map(({ id, criadoEm }) => (
						<label
							key={id}
							className="shrink-0 cursor-pointer overflow-hidden rounded-canto outline-offset-2 has-checked:outline-3 has-checked:outline-linha has-focus-visible:outline-mostarda"
						>
							<input
								type="radio"
								name="foto"
								className="sr-only"
								checked={id === foto.id}
								onChange={() =>
									navigate({
										search: { foto: id },
										replace: true,
										resetScroll: false,
									})
								}
							/>
							<img
								src={enderecoDaFoto(id, "miniatura")}
								alt={`Foto de ${escreverData(criadoEm)}`}
								className="h-20 w-28 bg-tinta/40 object-cover"
							/>
						</label>
					))}
				</div>
			</fieldset>

			{mensagens.length === 0 && !enviando && (
				<div className="flex flex-col items-start gap-2.5">
					<p className="mb-1 text-xl">
						Pergunte o que quiser sobre este ambiente, ou comece por aqui:
					</p>
					{COMECOS.map((comeco) => (
						<button
							key={comeco}
							type="button"
							onClick={() => enviar(comeco)}
							className={estiloOpcao}
						>
							{comeco}
						</button>
					))}
				</div>
			)}

			<ol aria-live="polite" className="flex flex-col gap-8">
				{mensagens.map((mensagem, posicao) => (
					<li
						key={mensagem.id}
						ref={
							posicao === mensagens.length - 1 && !enviando ? fim : undefined
						}
						className="flex scroll-mt-4 flex-col gap-4"
					>
						<Pergunta>{mensagem.pergunta}</Pergunta>
						<Resposta
							mensagem={mensagem}
							ambiente={ambiente}
							fotoAtualId={foto.id}
						/>
					</li>
				))}
				{/* Some quando a lista atualizada já traz esta pergunta. */}
				{enviando && mensagens.length === enviando.total && (
					<li ref={fim} className="flex scroll-mt-4 flex-col gap-4">
						<Pergunta>{enviando.pergunta}</Pergunta>
						<Pensando padrao={ambiente.padrao} />
					</li>
				)}
			</ol>
		</Tela>
	);
}

function Resposta({
	mensagem,
	ambiente,
	fotoAtualId,
}: {
	mensagem: Mensagem;
	ambiente: { id: string; padrao: number };
	fotoAtualId: string;
}) {
	if (mensagem.status === "pendente") {
		return <Pensando padrao={ambiente.padrao} />;
	}
	if (mensagem.status === "erro") {
		return (
			<TentarDeNovo mensagemId={mensagem.id} erro={mensagem.erro ?? "falhou"} />
		);
	}
	return (
		<>
			<p className="text-xl whitespace-pre-line">{mensagem.resposta}</p>
			{mensagem.ideias.length > 0 && (
				<EscolherIdeias
					ideias={mensagem.ideias}
					ambienteId={ambiente.id}
					fotoId={mensagem.fotoId ?? fotoAtualId}
				/>
			)}
		</>
	);
}

function Pergunta({ children }: { children: string }) {
	return (
		<p className="max-w-[85%] self-end rounded-canto bg-linha px-4 py-2.5 break-words whitespace-pre-line text-tinta">
			{children}
		</p>
	);
}

function Pensando({ padrao }: { padrao: number }) {
	return (
		<div className="overflow-hidden rounded-canto bg-feltro">
			<FaixaEmTrabalho padrao={padrao} rotulo="Pensando na resposta" />
			<p className="px-3.5 py-3">Olhando a foto e pensando...</p>
		</div>
	);
}

function EscolherIdeias({
	ideias,
	ambienteId,
	fotoId,
}: {
	ideias: { titulo: string; pedido: string }[];
	ambienteId: string;
	fotoId: string;
}) {
	const queryClient = useQueryClient();
	const navigate = useNavigate();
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
			await navigate({
				to: "/app/ambientes/$ambienteId/fotos/$imagemId",
				params: { ambienteId, imagemId: resultado.fotoId },
				hash: "versoes",
			});
		} catch {
			setErro("O pedido não foi enviado. Confira a internet e tente de novo.");
		} finally {
			setOcupado(false);
		}
	}

	return (
		<fieldset className="flex flex-col gap-2.5">
			<legend className="mb-2.5 text-linha-suave">
				Marque as que quiser e veja todas juntas na foto
			</legend>
			{ideias.map(({ titulo, pedido }, posicao) => (
				<label
					key={titulo}
					className="flex cursor-pointer items-start gap-3 rounded-canto bg-feltro p-3.5 not-has-checked:hover:bg-feltro-claro has-checked:bg-linha has-checked:text-tinta has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-mostarda"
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
			<p role="alert" className="text-aviso empty:hidden">
				{erro}
			</p>
			<Botao
				estilo="secundario"
				disabled={ocupado}
				onClick={verComoFica}
				className="mt-1"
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
					className={estiloLink}
				>
					{ocupado ? "Um instante..." : "Tentar de novo"}
				</button>
			)}
		</div>
	);
}
