export const contarFotos = (total: number) =>
	total === 0
		? "Nenhuma foto ainda"
		: total === 1
			? "1 foto"
			: `${total} fotos`;

export const contarVersoes = (total: number) =>
	total === 1 ? "1 versão" : `${total} versões`;

const emLista = new Intl.ListFormat("pt-BR", { type: "conjunction" });

// As ideias marcadas na conversa chegam como "Tapete macio + Luz quente".
export const escreverPedido = (pedido: string) =>
	emLista.format(
		pedido
			.split(" + ")
			.map((ideia, posicao) =>
				posicao === 0 ? ideia : ideia.charAt(0).toLowerCase() + ideia.slice(1),
			),
	);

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
	falhou: "A imagem não ficou pronta. Tente de novo.",
};

export const MENSAGEM_DE_CONVERSA = {
	limite: "As mensagens deste mês acabaram. No dia 1º a conversa volta.",
	nao_encontrada: "Esta foto não existe mais. Escolha outra.",
	recusado: "Não consigo ajudar com esta pergunta. Tente de outro jeito.",
	indisponivel: "A conversa está fora do ar. Avise quem cuida do aplicativo.",
	demorou: "A resposta demorou demais e parou. Tente de novo.",
	falhou: "A resposta não chegou. Tente de novo.",
};

export const MENSAGEM_DE_DITADO = {
	sem_suporte:
		"Este navegador não deixa usar o microfone aqui. Escreva no campo.",
	negado:
		"O microfone não foi liberado. Permita o uso nas configurações do navegador ou escreva no campo.",
	sem_microfone: "Não encontrei um microfone. Escreva no campo.",
	nada: "Não ouvi nada. Fale mais perto do celular e tente outra vez.",
	limite:
		"Os ditados deste mês acabaram. No dia 1º eles voltam. Até lá, escreva no campo.",
	indisponivel:
		"O ditado está fora do ar. Escreva no campo e avise quem cuida do aplicativo.",
	falhou:
		"Não deu para escrever o que você disse. Sua fala está guardada, não precisa repetir.",
};

export const MENSAGEM_DE_CONTATO = {
	faltando: "Preencha nome, e-mail e mensagem.",
	email_invalido:
		"Confira o e-mail. Ele precisa ser parecido com nome@site.com.",
	muitas:
		"Chegaram muitas mensagens na última hora. A sua continua aqui: tente mais tarde.",
	indisponivel:
		"O contato está fora do ar. Sua mensagem continua aqui: tente mais tarde.",
	falhou: "A mensagem não foi enviada. Confira a internet e tente de novo.",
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

const formatoCurto = new Intl.DateTimeFormat("pt-BR", {
	day: "numeric",
	month: "short",
	timeZone: "America/Sao_Paulo",
});

// Cabe embaixo de uma foto em pé, no celular.
export const escreverDataCurta = (data: Date) => formatoCurto.format(data);

export const enderecoDaFoto = (
	imagemId: string,
	versao: "original" | "miniatura",
) => `/api/fotos/${imagemId}/${versao}`;
