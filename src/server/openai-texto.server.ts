import { z } from "zod";
import { type Estilo, emDataUrl } from "./openai.server";
import {
	chamarOpenAI,
	ErroDaIA,
	esquemaDeAcesso,
	type Tempos,
} from "./openai-chamada.server";
import { anotar, registrar } from "./registro.server";

const esquema = esquemaDeAcesso.extend({
	// Na comparação com fotos reais, foi o que sempre trouxe ideias prontas.
	MODELO_DE_TEXTO: z
		.string()
		.optional()
		.transform((valor) => valor || "gpt-6.1-terra"),
});

export type ConfigDeTexto = z.output<typeof esquema>;

export const lerConfigDeTexto = (origem: Record<string, string | undefined>) =>
	esquema.parse(origem);

export type Ideia = { titulo: string; pedido: string };

export type Turno = { pergunta: string; resposta: string; ideias: Ideia[] };

export type PerguntaSobreFoto = {
	ambiente: string;
	estilos: Estilo[];
	historico: Turno[];
	foto: Uint8Array;
	pergunta: string;
};

type ComCusto<T> = T & { custoMicrodolares: number };

export type IADeTexto = {
	conversar: (
		pergunta: PerguntaSobreFoto,
	) => Promise<ComCusto<{ resposta: string; ideias: Ideia[] }>>;
	descreverEstilo: (imagem: Uint8Array) => Promise<ComCusto<Estilo>>;
};

const REGRAS_DA_CONVERSA = [
	"Você ajuda uma pessoa a ter ideias para a própria casa. Ela gosta de cuidar do lar e não é da área.",
	"Escreva em português do Brasil, com palavras simples e tom caloroso e direto. Use texto corrido, sem listas, títulos, negrito ou emojis. A resposta tem de 2 a 4 frases curtas.",
	"Olhe a foto antes de responder e fale do que aparece nela. Se algo não dá para ver, diga isso em vez de supor.",
	"Aproveite o que já existe no cômodo. Prefira mudanças simples, como cor, luz, tecido, planta e disposição dos móveis. Só lembre de consultar um profissional se a ideia derrubar ou abrir parede, ou mexer em elétrica, gás ou encanamento. Pintar e decorar não precisam disso.",
	"Não invente preços, marcas ou lojas. Se a conversa sair do assunto casa, responda com gentileza em uma frase e volte ao cômodo.",
	"Sempre que a pessoa quiser mudar algo ou pedir sugestões, traga em ideias de 3 a 5 mudanças que dá para ver na foto do cômodo. Deixe vazio só quando não houver nada a mudar. As ideias aparecem em cartões logo abaixo da resposta, então não as repita no texto.",
	"A pessoa marca quantas ideias quiser e vê todas juntas em uma imagem só. Por isso elas formam um conjunto: combinam em cores e clima, e cada uma mexe em uma parte diferente do cômodo. Nunca traga duas alternativas para a mesma parte, como duas cores para as paredes. Se houver mais de um caminho, escolha o melhor para as ideias e comente o outro na resposta.",
	"O título de cada ideia tem de 2 a 5 palavras. O pedido é uma instrução completa, em uma frase curta, para editar a foto: diga o que muda, onde e com quais cores e materiais. Quem lê o pedido não vê esta conversa nem as outras ideias, então cada uma também precisa funcionar sozinha.",
].join("\n");

const REGRAS_DO_ESTILO = [
	"Descreva o estilo de decoração desta imagem, para a pessoa usar em outros cômodos da casa.",
	"Escreva em português do Brasil, com palavras simples.",
	"O nome tem de 1 a 3 palavras e soa como algo que a pessoa diria, por exemplo: Praia clara.",
	"A descrição tem uma ou duas frases sobre cores, materiais, tecidos, luz e clima. Não cite móveis específicos, o tipo de cômodo nem a posição das coisas.",
].join("\n");

const texto = { type: "string" };

const objeto = (propriedades: Record<string, unknown>) => ({
	type: "object",
	properties: propriedades,
	required: Object.keys(propriedades),
	additionalProperties: false,
});

const FORMATO_DA_CONVERSA = objeto({
	resposta: texto,
	ideias: {
		type: "array",
		maxItems: 5,
		items: objeto({ titulo: texto, pedido: texto }),
	},
});

const FORMATO_DO_ESTILO = objeto({ nome: texto, descricao: texto });

const esquemaDaConversa = z.object({
	resposta: z.string().min(1),
	ideias: z.array(
		z.object({ titulo: z.string().min(1), pedido: z.string().min(1) }),
	),
});

const esquemaDoEstilo = z.object({
	nome: z.string().min(1),
	descricao: z.string().min(1),
});

const esquemaDaResposta = z.object({
	status: z.string(),
	output: z.array(
		z.object({
			type: z.string(),
			content: z
				.array(
					z.object({ type: z.string(), text: z.string().optional() }).loose(),
				)
				.optional(),
		}),
	),
	usage: z.object({
		input_tokens: z.number(),
		input_tokens_details: z.object({ cached_tokens: z.number() }).optional(),
		output_tokens: z.number(),
	}),
});

// Dólares por milhão de tokens, que equivalem a microdólares por token.
const PRECOS: Record<
	string,
	{ entrada: number; cache: number; saida: number }
> = {
	"gpt-6-luna": { entrada: 0.1, cache: 0.01, saida: 0.5 },
	"gpt-6.1-terra": { entrada: 1, cache: 0.05, saida: 5 },
};

const emTexto = ({ resposta, ideias }: Turno) =>
	[
		resposta,
		...ideias.map(({ titulo, pedido }) => `${titulo}: ${pedido}`),
	].join("\n");

export function criarIADeTexto(
	config: ConfigDeTexto,
	tempos: Tempos = { limite: 60_000, pausa: 1_500 },
): IADeTexto {
	const modelo = config.MODELO_DE_TEXTO;

	async function perguntar<T>(
		instrucoes: string,
		entrada: unknown[],
		nome: string,
		formato: unknown,
		leitor: z.ZodType<T>,
	) {
		const { status, output, usage } = esquemaDaResposta.parse(
			await chamarOpenAI(
				config,
				"/responses",
				modelo,
				{
					model: modelo,
					instructions: instrucoes,
					input: entrada,
					reasoning: { effort: "none" },
					max_output_tokens: 1500,
					text: {
						format: {
							type: "json_schema",
							name: nome,
							strict: true,
							schema: formato,
						},
					},
					store: false,
				},
				tempos,
			),
		);

		const preco = PRECOS[modelo];
		const emCache = usage.input_tokens_details?.cached_tokens ?? 0;
		const custoMicrodolares = preco
			? Math.ceil(
					(usage.input_tokens - emCache) * preco.entrada +
						emCache * preco.cache +
						usage.output_tokens * preco.saida,
				)
			: 0;
		anotar({
			modelo,
			tokens: `${usage.input_tokens}/${usage.output_tokens}`,
			custo_usd: custoMicrodolares / 1_000_000,
		});

		const partes = output.flatMap((item) => item.content ?? []);
		if (partes.some((parte) => parte.type === "refusal")) {
			throw new ErroDaIA("recusado", "A OpenAI recusou responder");
		}
		const conteudo = partes.find((parte) => parte.type === "output_text")?.text;
		if (status !== "completed" || !conteudo) {
			throw new ErroDaIA("falhou", `Resposta incompleta: ${status}`);
		}
		return { ...leitor.parse(JSON.parse(conteudo)), custoMicrodolares };
	}

	return {
		conversar({ ambiente, estilos, historico, foto, pergunta }) {
			const contexto = [
				REGRAS_DA_CONVERSA,
				`O cômodo se chama "${ambiente}".`,
				estilos.length > 0 &&
					`Estilos de que a pessoa gosta: ${estilos.map(({ nome, descricao }) => `${nome} (${descricao})`).join("; ")}`,
			];
			return perguntar(
				contexto.filter(Boolean).join("\n\n"),
				[
					...historico.flatMap((turno) => [
						{ role: "user", content: turno.pergunta },
						{ role: "assistant", content: emTexto(turno) },
					]),
					{
						role: "user",
						content: [
							{ type: "input_text", text: pergunta },
							{ type: "input_image", image_url: emDataUrl(foto) },
						],
					},
				],
				"conversa",
				FORMATO_DA_CONVERSA,
				esquemaDaConversa,
			);
		},

		descreverEstilo(imagem) {
			return perguntar(
				REGRAS_DO_ESTILO,
				[
					{
						role: "user",
						content: [{ type: "input_image", image_url: emDataUrl(imagem) }],
					},
				],
				"estilo",
				FORMATO_DO_ESTILO,
				esquemaDoEstilo,
			);
		},
	};
}

let ia: IADeTexto | null | undefined;

// Devolve null quando falta a chave, para as telas avisarem em vez de quebrar.
export function obterIADeTexto() {
	if (ia === undefined) {
		const config = esquema.safeParse(process.env);
		if (!config.success) {
			registrar.erro("conversa.sem_configuracao", {
				campos: config.error.issues.map(({ path }) => path.join(".")).join(","),
			});
		}
		ia = config.success ? criarIADeTexto(config.data) : null;
	}
	return ia;
}
