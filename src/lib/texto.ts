export const contarFotos = (total: number) =>
	total === 0
		? "Nenhuma foto ainda"
		: total === 1
			? "1 foto"
			: `${total} fotos`;

export const contarVersoes = (total: number) =>
	total === 1 ? "1 versão" : `${total} versões`;

export const MENSAGEM_DE_RECUSA = {
	limite: "As imagens deste mês acabaram. No dia 1º você pode criar mais.",
	nao_encontrada: "Esta foto não existe mais.",
	estilo_nao_encontrado: "Este estilo não existe mais. Escolha outro.",
	indisponivel:
		"A criação de imagens está fora do ar. Avise quem cuida do aplicativo.",
};

export const MENSAGEM_DE_ERRO = {
	recusado: "Este pedido não pôde ser atendido. Tente escrever de outro jeito.",
	indisponivel: MENSAGEM_DE_RECUSA.indisponivel,
	demorou: "Demorou mais do que devia e parou. Tente de novo.",
	falhou: "As opções não ficaram prontas. Tente de novo.",
};

export const MENSAGEM_DE_CONVERSA = {
	limite: "As mensagens deste mês acabaram. No dia 1º a conversa volta.",
	nao_encontrada: "Esta foto não existe mais. Escolha outra.",
	recusado: "Não consigo ajudar com esta pergunta. Tente de outro jeito.",
	indisponivel: "A conversa está fora do ar. Avise quem cuida do aplicativo.",
	demorou: "A resposta demorou demais e parou. Tente de novo.",
	falhou: "A resposta não chegou. Tente de novo.",
};

export const nomeDoArquivo = (ambiente: string) =>
	`meu-canto-${ambiente
		.normalize("NFD")
		.replace(/[^a-zA-Z0-9 ]/g, "")
		.trim()
		.replace(/ +/g, "-")
		.toLowerCase()}.jpg`;

// Fuso fixo para o servidor e o celular escreverem a mesma data.
const formatoDeData = new Intl.DateTimeFormat("pt-BR", {
	day: "numeric",
	month: "long",
	timeZone: "America/Sao_Paulo",
});

export const escreverData = (data: Date) => formatoDeData.format(data);

export const enderecoDaFoto = (
	imagemId: string,
	versao: "original" | "miniatura",
) => `/api/fotos/${imagemId}/${versao}`;
