import { createHmac, timingSafeEqual } from "node:crypto";
import { obterArmazenamento } from "./armazenamento.server";
import { obterBanco } from "./db/conexao.server";
import { obterEnv } from "./env.server";
import { desistirDaGeracao, executarGeracao } from "./geracoes.server";
import { criarGerador, lerConfigDeImagem } from "./openai.server";
import { acompanharTarefa, anotarErro, medir } from "./registro.server";

export const CAMINHO_DA_TAREFA = "/api/tarefas/geracao";

// Um pouco além do tempo máximo que a criação de uma imagem pode levar.
const PRAZO = "300s";

const ENDERECO_DO_TOKEN =
	"http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token";

// Dentro do Google Cloud, o próprio ambiente identifica a conta de serviço.
async function pedirToken() {
	const resposta = await fetch(ENDERECO_DO_TOKEN, {
		headers: { "metadata-flavor": "Google" },
	});
	if (!resposta.ok) throw new Error(`Sem token do Google: ${resposta.status}`);
	const { access_token } = await resposta.json();
	return String(access_token);
}

type Configuracao = {
	fila: string;
	urlDoApp: string;
	segredo: string;
	// Só mudam nos testes.
	api?: string;
	obterToken?: () => Promise<string>;
};

// A fila chama o próprio app, que é público. A assinatura garante que o pedido
// saiu daqui.
export function criarFila({
	fila,
	urlDoApp,
	segredo,
	api = "https://cloudtasks.googleapis.com/v2",
	obterToken = pedirToken,
}: Configuracao) {
	const assinar = (geracaoId: string) =>
		createHmac("sha256", segredo).update(`geracao:${geracaoId}`).digest("hex");

	return {
		async enfileirar(geracaoId: string) {
			await medir("fila", "criar tarefa", async () => {
				const resposta = await fetch(`${api}/${fila}/tasks`, {
					method: "POST",
					headers: {
						authorization: `Bearer ${await obterToken()}`,
						"content-type": "application/json",
					},
					body: JSON.stringify({
						task: {
							dispatchDeadline: PRAZO,
							httpRequest: {
								httpMethod: "POST",
								url: new URL(CAMINHO_DA_TAREFA, urlDoApp).href,
								headers: {
									"content-type": "application/json",
									"x-assinatura": assinar(geracaoId),
								},
								body: btoa(JSON.stringify({ geracaoId })),
							},
						},
					}),
				});
				if (!resposta.ok) {
					throw new Error(
						`Cloud Tasks ${resposta.status}: ${await resposta.text()}`,
					);
				}
			});
		},

		conferir(geracaoId: string, assinatura: string | null) {
			const esperada = Buffer.from(assinar(geracaoId));
			const recebida = Buffer.from(assinatura ?? "");
			return (
				esperada.length === recebida.length &&
				timingSafeEqual(esperada, recebida)
			);
		},
	};
}

export function obterFila() {
	const env = obterEnv();
	return env.FILA_DE_GERACOES
		? criarFila({
				fila: env.FILA_DE_GERACOES,
				urlDoApp: env.BETTER_AUTH_URL,
				segredo: env.BETTER_AUTH_SECRET,
			})
		: null;
}

export const executarAgora = (geracaoId: string) =>
	executarGeracao(
		obterBanco(),
		obterArmazenamento(),
		criarGerador(lerConfigDeImagem(process.env)),
		geracaoId,
	);

// O Cloud Run só dá CPU enquanto atende um pedido. Por isso, lá a imagem é criada
// em outra chamada, feita pelo Cloud Tasks. Em casa, continua neste processo.
export async function enfileirarGeracao(geracaoId: string) {
	const fila = obterFila();
	if (!fila) {
		void acompanharTarefa("geracao.executar", { geracao: geracaoId }, () =>
			executarAgora(geracaoId),
		);
		return;
	}
	try {
		await fila.enfileirar(geracaoId);
	} catch (erro) {
		// Sem isto, a pessoa esperaria 5 minutos por uma imagem que não vem.
		anotarErro(erro);
		await desistirDaGeracao(obterBanco(), geracaoId);
	}
}
