import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { estiloLink } from "../components/botao";
import { Contato } from "../components/contato";
import { ESTILO_INICIAL, Mostruario, tecidoDe } from "../components/mostruario";
import { Pano } from "../components/tecido";
import { lerPaginaPublicaFn } from "../lib/publico";

const TITULO = "Meu Canto: veja como o cômodo pode ficar";
const DESCRICAO =
	"Fotografe um cômodo, conte o que imagina e veja como ele pode ficar. Cada ideia fica guardada no cômodo a que pertence.";

export const Route = createFileRoute("/")({
	loader: () => lerPaginaPublicaFn(),
	staleTime: Number.POSITIVE_INFINITY,
	head: ({ loaderData }) => ({
		meta: [
			{ title: TITULO },
			{ name: "description", content: DESCRICAO },
			{ property: "og:type", content: "website" },
			{ property: "og:locale", content: "pt_BR" },
			{ property: "og:title", content: TITULO },
			{ property: "og:description", content: DESCRICAO },
			{
				property: "og:image",
				content: `${loaderData?.endereco ?? ""}/exemplo/cartao.jpg`,
			},
			{ name: "twitter:card", content: "summary_large_image" },
		],
	}),
	component: PaginaPublica,
});

// Telas de verdade, fotografadas do app com a sala de exemplo.
const TELAS = [
	{
		tela: "falar",
		alt: "Tela da foto: a pessoa fala, e o pedido aparece escrito no campo",
		corte: "aspect-[390/735]",
		titulo: "Fale, e o pedido se escreve",
		texto:
			"O texto aparece enquanto a pessoa fala. Ela confere, muda o que quiser e só então envia.",
	},
	{
		tela: "ideias",
		alt: "Tela da conversa: quatro ideias para a sala, com duas marcadas",
		corte: "aspect-[390/665]",
		titulo: "Marque as ideias que combinam",
		texto:
			"Sem saber o que pedir? O app olha a foto e sugere de 3 a 5 mudanças. As marcadas aparecem juntas em uma imagem só.",
	},
	{
		tela: "ambiente",
		alt: "Tela do ambiente Sala, com as versões favoritas e a foto original",
		corte: "aspect-[390/585]",
		titulo: "Tudo fica no cômodo",
		texto:
			"Foto, pedidos e versões ficam juntos na Sala, no Quarto ou na Varanda. As favoritas vêm primeiro.",
	},
];

const POR_DENTRO = [
	{
		titulo: "O cômodo continua o mesmo",
		texto:
			"Cada ajuste leva também a foto original como referência, para janelas, portas e proporções não irem mudando a cada pedido.",
	},
	{
		titulo: "Dá para sair no meio",
		texto:
			"O pedido é gravado antes de começar. Se o celular apagar ou a internet cair, a imagem espera pronta na volta.",
	},
	{
		titulo: "A casa é de quem mora nela",
		texto:
			"As fotos ficam em um espaço privado e perdem a localização antes de sair do celular. Só entra quem foi convidado.",
	},
	{
		titulo: "Barato de manter",
		texto:
			"Uma imagem custa cerca de 5 centavos de dólar e fica pronta em uns 15 segundos. O banco dorme quando ninguém usa.",
	},
];

function PaginaPublica() {
	const { portfolio } = Route.useLoaderData();
	const [estilo, setEstilo] = useState(ESTILO_INICIAL);
	const tecido = tecidoDe(estilo);

	return (
		<>
			<main>
				<Mostruario
					estilo={estilo}
					aoEscolher={setEstilo}
					portfolio={portfolio}
				/>

				<section
					id="como-funciona"
					aria-labelledby="titulo-como"
					className="bg-linha px-4 pb-20 text-tinta lg:px-14 lg:pb-28"
				>
					<div className="mx-auto grid max-w-[82rem] gap-x-8 gap-y-14 md:grid-cols-3 xl:grid-cols-[1.15fr_1fr_1fr_1fr]">
						<div className="pt-16 md:col-span-3 xl:col-span-1 xl:pt-28">
							<h2
								id="titulo-como"
								className="text-[2.125rem] lg:text-[2.75rem]"
							>
								Do pedido à imagem, com palavras de casa
							</h2>
							<p className="mt-5 max-w-md text-xl">
								Estas são telas do app, com a mesma sala de exemplo. Tudo foi
								pensado para usar em pé, no meio do cômodo, com uma mão só.
							</p>
						</div>
						{TELAS.map(({ tela, alt, corte, titulo, texto }) => (
							<article key={tela}>
								<div className={`picotado overflow-hidden ${corte}`}>
									<img
										src={`/exemplo/tela-${tela}.webp`}
										alt={alt}
										width={780}
										height={1688}
										loading="lazy"
										className="h-auto w-full"
									/>
								</div>
								<h3 className="mt-6 font-nome text-[1.625rem] leading-[1.1]">
									{titulo}
								</h3>
								<p className="mt-2.5 max-w-md">{texto}</p>
							</article>
						))}
					</div>
				</section>

				<div className="h-24 bg-garrafa lg:h-32">
					<div className="picotado h-full">
						<Pano padrao={tecido} escala={3} />
					</div>
				</div>

				<section
					aria-labelledby="titulo-porque"
					className="px-4 pt-16 pb-20 lg:px-14 lg:pt-24 lg:pb-28"
				>
					<div className="mx-auto max-w-[82rem]">
						<div className="grid items-end gap-x-16 gap-y-6 lg:grid-cols-[7fr_5fr]">
							<h2
								id="titulo-porque"
								className="text-[clamp(2.5rem,4.3vw,4.25rem)]"
							>
								Fiz para a minha mãe, que vive imaginando a casa de outro jeito
							</h2>
							<p className="max-w-[62ch] text-xl">
								Ela fotografava os cômodos e pedia ideias em um aplicativo de
								conversa. O limite de uso fazia uma ideia levar dias, e as
								imagens se perdiam no meio das mensagens. No Meu Canto, cada
								ideia fica no cômodo a que pertence.
							</p>
						</div>
						<dl className="mt-14 grid gap-x-12 gap-y-9 md:grid-cols-2 lg:mt-20">
							{POR_DENTRO.map(({ titulo, texto }) => (
								<div
									key={titulo}
									className="border-t-2 border-feltro-claro pt-5"
								>
									<dt className="font-nome text-[1.625rem] leading-[1.1]">
										{titulo}
									</dt>
									<dd className="mt-2.5 max-w-[56ch] text-linha-suave">
										{texto}
									</dd>
								</div>
							))}
						</dl>
						<p className="mt-14 max-w-[62ch]">
							Feito com TanStack Start, React, Bun, Postgres e armazenamento no
							Neon e modelos de imagem, texto e voz da OpenAI.
						</p>
					</div>
				</section>

				<section
					id="contato"
					aria-labelledby="titulo-contato"
					className="grid bg-feltro lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
				>
					<div className="relative flex min-h-56 items-center justify-center overflow-hidden px-4 lg:min-h-0">
						<div className="absolute inset-0">
							<Pano padrao={tecido} escala={5} />
						</div>
						<h2
							id="titulo-contato"
							className="relative rounded-canto bg-garrafa px-8 py-5 text-[2.125rem] lg:px-10 lg:py-7 lg:text-[2.75rem]"
						>
							Fale comigo
						</h2>
					</div>
					<div className="relative overflow-hidden px-4 py-14 lg:px-14 lg:py-24">
						<div className="max-w-2xl">
							<p className="mb-8 text-xl">
								Quer saber mais sobre o projeto ou conversar sobre um trabalho?
								Escreva por aqui.
							</p>
							<Contato />
						</div>
					</div>
				</section>
			</main>
			<footer className="flex flex-wrap items-center gap-x-8 gap-y-1 px-4 py-8 lg:px-14">
				<p className="mr-auto max-w-[60ch] py-2 text-linha-suave">
					A sala desta página não existe: foi criada para o exemplo e mudada
					pelo próprio Meu Canto.
				</p>
				{portfolio && (
					<a href={portfolio} className={estiloLink}>
						Portfólio
					</a>
				)}
				<Link to="/entrar" className={estiloLink}>
					Entrar
				</Link>
			</footer>
		</>
	);
}
