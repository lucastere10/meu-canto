import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { acharPronto, ESTILOS_PRONTOS } from "../lib/estilos-prontos";
import { estilos as estilosDeBotao } from "./botao";
import { IconeTrocar } from "./icones";
import { Pano } from "./tecido";

type EstiloId = (typeof ESTILOS_PRONTOS)[number]["id"];

// O tecido que representa cada estilo no mostruário.
const TECIDO: Record<EstiloId, number> = {
	aconchegante: 2,
	industrial: 0,
	"claro-e-leve": 1,
	natural: 4,
};

export const ESTILO_INICIAL: EstiloId = "industrial";

export const tecidoDe = (estilo: EstiloId) => TECIDO[estilo];

// Na vertical, a foto é cortada nas laterais e precisa de mais resolução.
const TAMANHOS = "max(100vw, 105svh)";

const endereco = (nome: string, largura: number) =>
	`/exemplo/${nome}-${largura}.webp`;

const fontes = (nome: string) =>
	`${endereco(nome, 800)} 800w, ${endereco(nome, 1536)} 1536w`;

function carregar(nome: string) {
	const imagem = new Image();
	imagem.sizes = TAMANHOS;
	imagem.srcset = fontes(nome);
	return imagem.decode().catch(() => {});
}

function Sala({ nome, className = "" }: { nome: string; className?: string }) {
	const estilo = acharPronto(nome);
	return (
		<img
			src={endereco(nome, 1536)}
			srcSet={fontes(nome)}
			sizes={TAMANHOS}
			alt={
				estilo
					? `Sala de exemplo no estilo ${estilo.nome}`
					: "Sala de exemplo antes da mudança, com paredes vazias e sofá cinza"
			}
			className={`absolute inset-0 size-full object-cover object-[50%_60%] ${className}`}
		/>
	);
}

export function Mostruario({
	estilo,
	aoEscolher,
	portfolio,
}: {
	estilo: EstiloId;
	aoEscolher: (estilo: EstiloId) => void;
	portfolio: string | null;
}) {
	// A sala começa sem graça, e o primeiro tecido desce assim que carrega.
	const [cena, setCena] = useState({ atual: "antes", anterior: "antes" });
	const pedida = useRef<string>("antes");

	async function mostrar(nome: string) {
		pedida.current = nome;
		await carregar(nome);
		if (pedida.current !== nome) return;
		setCena(({ atual }) =>
			atual === nome
				? { atual, anterior: atual }
				: { atual: nome, anterior: atual },
		);
	}

	// biome-ignore lint/correctness/useExhaustiveDependencies: só na abertura da página
	useEffect(() => {
		const espera = setTimeout(async () => {
			await mostrar(estilo);
			// Com as outras já carregadas, cada troca começa na hora.
			for (const { id } of ESTILOS_PRONTOS) void carregar(id);
		}, 700);
		return () => clearTimeout(espera);
	}, []);

	const vestida = cena.atual !== "antes";

	return (
		<section className="relative flex min-h-svh flex-col overflow-hidden">
			<div className="relative min-h-[27rem] flex-1 overflow-hidden lg:absolute lg:inset-0 lg:min-h-0">
				<Sala key={`fundo-${cena.anterior}`} nome={cena.anterior} />
				{cena.atual !== cena.anterior && (
					<Sala key={cena.atual} nome={cena.atual} className="vestindo" />
				)}
				{vestida && cena.atual !== cena.anterior && (
					<div
						key={`pano-${cena.atual}`}
						className="pano-descendo pointer-events-none absolute inset-0"
					>
						<div className="picotado absolute inset-x-0 top-full h-32">
							<Pano padrao={TECIDO[estilo]} />
						</div>
					</div>
				)}
				<div className="absolute right-4 bottom-4 flex flex-col items-end gap-2.5">
					<p className="rounded-canto bg-tinta/85 px-3 py-1 text-[1.0625rem]">
						Sala de exemplo
					</p>
					<button
						type="button"
						onClick={() => mostrar(vestida ? "antes" : estilo)}
						className="inline-flex min-h-14 items-center gap-2.5 rounded-canto bg-linha px-4 text-xl font-semibold text-tinta transition-colors duration-150 hover:bg-linha-suave active:bg-linha-suave"
					>
						<IconeTrocar />
						{vestida ? "Ver antes" : "Ver depois"}
					</button>
				</div>
			</div>

			<header className="absolute top-0 left-0 w-full bg-garrafa lg:w-auto lg:rounded-br-canto">
				<nav
					aria-label="Principal"
					className="flex min-h-16 items-center gap-7 px-4 lg:px-14"
				>
					<span className="mr-auto font-nome text-[1.625rem] lg:mr-4">
						Meu Canto
					</span>
					<a href="#como-funciona" className={`${estiloMenu} max-sm:hidden`}>
						Como funciona
					</a>
					{portfolio && (
						<a href={portfolio} className={`${estiloMenu} max-sm:hidden`}>
							Portfólio
						</a>
					)}
					<Link to="/entrar" className={estiloMenu}>
						Entrar
					</Link>
				</nav>
			</header>

			<fieldset className="absolute inset-x-4 top-16 grid grid-cols-4 gap-2 lg:top-0 lg:right-4 lg:left-auto lg:w-[min(46vw,45rem)] lg:gap-3">
				<legend className="sr-only">Vista a sala com um estilo</legend>
				{ESTILOS_PRONTOS.map(({ id, nome }) => (
					<label
						key={id}
						className="group @container relative h-52 cursor-pointer overflow-hidden lg:h-[23rem]"
					>
						<input
							type="radio"
							name="estilo"
							className="peer sr-only"
							checked={estilo === id}
							onChange={() => {
								aoEscolher(id);
								void mostrar(id);
							}}
							onClick={() => {
								// Tocar de novo no mesmo tecido, depois de ver o antes.
								if (estilo === id) void mostrar(id);
							}}
						/>
						<span className="picotado absolute inset-0 -translate-y-12 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-9 peer-checked:translate-y-0 lg:-translate-y-40 lg:group-hover:-translate-y-36 lg:peer-checked:translate-y-0">
							<Pano padrao={TECIDO[id]} />
							<span className="absolute bottom-9 left-1/2 flex h-30 w-9 -translate-x-1/2 items-center justify-center rounded-canto bg-garrafa text-[1.0625rem] font-semibold whitespace-nowrap [writing-mode:vertical-rl] group-has-checked:bg-linha group-has-checked:text-tinta group-has-focus-visible:outline-3 group-has-focus-visible:outline-mostarda @min-[8.5rem]:right-3 @min-[8.5rem]:left-3 @min-[8.5rem]:h-12 @min-[8.5rem]:w-auto @min-[8.5rem]:translate-x-0 @min-[8.5rem]:[writing-mode:horizontal-tb]">
								{nome}
							</span>
						</span>
					</label>
				))}
			</fieldset>

			<div className="relative bg-garrafa px-4 pt-6 pb-8 lg:mt-auto lg:w-[min(48vw,43rem)] lg:rounded-tr-canto lg:pt-9 lg:pr-12 lg:pb-10 lg:pl-14">
				<h1 className="text-[clamp(2.5rem,4.3vw,4.25rem)]">
					Escolha um tecido e veja a sala mudar
				</h1>
				<p className="mt-4 text-xl">
					No Meu Canto, você fotografa um cômodo, conta o que imagina e vê como
					ele pode ficar.
				</p>
				<div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
					<a href="#contato" className={estilosDeBotao.principal}>
						Falar comigo
					</a>
					<a href="#como-funciona" className={estiloMenu}>
						Como funciona
					</a>
				</div>
			</div>
		</section>
	);
}

const estiloMenu =
	"inline-flex min-h-12 items-center font-semibold underline decoration-transparent decoration-2 underline-offset-[6px] transition-colors duration-150 hover:decoration-mostarda";
