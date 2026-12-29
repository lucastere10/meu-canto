export const contarFotos = (total: number) =>
	total === 0
		? "Nenhuma foto ainda"
		: total === 1
			? "1 foto"
			: `${total} fotos`;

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
