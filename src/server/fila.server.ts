import { obterArmazenamento } from "./armazenamento.server";
import { obterBanco } from "./db/conexao.server";
import { executarGeracao } from "./geracoes.server";
import { criarGerador, lerConfigDeImagem } from "./openai.server";
import { acompanharTarefa } from "./registro.server";

// Responde na hora e trabalha em segundo plano, neste mesmo processo.
// Na homologação, o corpo desta função passa a criar uma tarefa no Cloud Tasks:
// o Cloud Run reduz a CPU de quem já respondeu, e o trabalho pararia no meio.
export function enfileirarGeracao(geracaoId: string) {
	void acompanharTarefa("geracao.executar", { geracao: geracaoId }, () =>
		executarGeracao(
			obterBanco(),
			obterArmazenamento(),
			criarGerador(lerConfigDeImagem(process.env)),
			geracaoId,
		),
	);
}
