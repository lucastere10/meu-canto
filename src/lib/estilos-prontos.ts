// Estilos que já vêm com o app. Não ficam no banco: para mudar um deles, a
// pessoa salva a própria versão.
export const ESTILOS_PRONTOS = [
	{
		id: "aconchegante",
		nome: "Aconchegante",
		descricao:
			"Tons de creme, caramelo e terracota, madeira em tom de mel e muitos tecidos macios, como mantas de tricô, almofadas e tapete felpudo. Luz amarela e suave de abajures, com clima de fim de tarde.",
	},
	{
		id: "industrial",
		nome: "Industrial",
		descricao:
			"Cinza, preto e marrom, com metal preto fosco, madeira escura com marcas de uso, couro e superfícies com cara de cimento queimado. Luminárias de metal com lâmpadas de filamento e luz quente em pontos marcados.",
	},
	{
		id: "claro-e-leve",
		nome: "Claro e leve",
		descricao:
			"Branco, areia e cinza bem claro, madeira clara e tecidos lisos de linho e algodão. Poucos objetos à vista, linhas simples e muita luz do dia, com cortinas finas.",
	},
	{
		id: "natural",
		nome: "Natural",
		descricao:
			"Verde-folha, bege e barro, com plantas de vários tamanhos em vasos de barro e cestos de palha. Fibras trançadas, madeira de cor natural, algodão cru e luz do dia, com clima de varanda.",
	},
] as const;

export const IDS_PRONTOS = ESTILOS_PRONTOS.map(({ id }) => id);

export const acharPronto = (id: string | undefined) =>
	ESTILOS_PRONTOS.find((pronto) => pronto.id === id);

const semAcento = (nome: string) =>
	nome
		.normalize("NFD")
		.replace(/\p{Diacritic}/gu, "")
		.trim()
		.toLowerCase();

// Quem salvou a própria versão de um estilo pronto vê só a dela.
export function prontosSemRepetir(seus: { nome: string }[]) {
	const nomes = new Set(seus.map(({ nome }) => semAcento(nome)));
	return ESTILOS_PRONTOS.filter(({ nome }) => !nomes.has(semAcento(nome)));
}
