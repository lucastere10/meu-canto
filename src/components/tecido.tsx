import { type CSSProperties, type ReactNode, useId } from "react";

type Trama = {
	largura: number;
	altura: number;
	fundo: string;
	fios: ReactNode;
};

// Cada tecido difere na trama, e não só na cor, para ser reconhecido
// também por quem não distingue bem as cores.
const TRAMAS: Trama[] = [
	{
		// Bordô de trama grossa
		largura: 8,
		altura: 8,
		fundo: "#a63446",
		fios: (
			<>
				<path d="M0 2h4M4 6h4" stroke="#c65a69" strokeWidth="2.4" />
				<path
					d="M2 4v4M6 0v4"
					stroke="#c65a69"
					strokeOpacity=".45"
					strokeWidth="2"
				/>
			</>
		),
	},
	{
		// Azul riscado
		largura: 14,
		altura: 14,
		fundo: "#2f6a96",
		fios: (
			<>
				<path d="M4 0v14" stroke="#dcebf4" strokeWidth="2.6" />
				<path d="M9 0v14M12 0v14" stroke="#8fbcd9" strokeWidth="1" />
			</>
		),
	},
	{
		// Laranja xadrez
		largura: 18,
		altura: 18,
		fundo: "#f0b27a",
		fios: (
			<path
				d="M4.5 0v18M0 4.5h18"
				stroke="#c4601c"
				strokeOpacity=".72"
				strokeWidth="9"
			/>
		),
	},
	{
		// Rosa espinha de peixe
		largura: 16,
		altura: 8,
		fundo: "#b9657a",
		fios: (
			<path
				d="M0 8L8 0L16 8M-4 4L0 0M16 0L20 4M0 16L8 8L16 16M0 0L8 -8L16 0"
				fill="none"
				stroke="#f3cdd3"
				strokeWidth="2.2"
			/>
		),
	},
	{
		// Verde-água de bolinhas
		largura: 16,
		altura: 16,
		fundo: "#a9d3cd",
		fios: (
			<g fill="#1f5c63">
				<circle cx="4" cy="4" r="2.8" />
				<circle cx="12" cy="12" r="2.8" />
			</g>
		),
	},
	{
		// Lilás de losangos
		largura: 18,
		altura: 22,
		fundo: "#75649f",
		fios: (
			<>
				<path d="M9 2L16 11L9 20L2 11Z" fill="#cfc4e6" />
				<path d="M9 7L12 11L9 15L6 11Z" fill="#75649f" />
			</>
		),
	},
];

function Trama({
	id,
	padrao,
	escala = 1,
}: {
	id: string;
	padrao: number;
	escala?: number;
}) {
	const trama = TRAMAS[padrao % TRAMAS.length];
	return (
		<defs>
			<pattern
				id={id}
				width={trama.largura}
				height={trama.altura}
				patternUnits="userSpaceOnUse"
				patternTransform={escala === 1 ? undefined : `scale(${escala})`}
			>
				<rect width={trama.largura} height={trama.altura} fill={trama.fundo} />
				{trama.fios}
			</pattern>
		</defs>
	);
}

// Contorno em zigue-zague, como o da tesoura de picotar.
function contornoPicotado(lado: number, dentes: number) {
	const passo = lado / dentes;
	const fundo = passo / 2;
	const pontos: string[] = [];
	for (let i = 0; i < dentes; i++) {
		pontos.push(`${i * passo} 0`, `${(i + 0.5) * passo} ${fundo}`);
	}
	for (let i = 0; i < dentes; i++) {
		pontos.push(`${lado} ${i * passo}`, `${lado - fundo} ${(i + 0.5) * passo}`);
	}
	for (let i = dentes; i > 0; i--) {
		pontos.push(`${i * passo} ${lado}`, `${(i - 0.5) * passo} ${lado - fundo}`);
	}
	for (let i = dentes; i > 0; i--) {
		pontos.push(`0 ${i * passo}`, `${fundo} ${(i - 0.5) * passo}`);
	}
	return `M${pontos.join("L")}Z`;
}

const CONTORNO = contornoPicotado(70, 7);

export function Amostra({
	padrao,
	className = "size-[70px]",
}: {
	padrao: number;
	className?: string;
}) {
	const id = useId();
	return (
		<svg
			viewBox="0 0 70 70"
			className={`shrink-0 ${className}`}
			aria-hidden="true"
		>
			<Trama id={id} padrao={padrao} />
			<path d={CONTORNO} fill={`url(#${id})`} />
		</svg>
	);
}

// Pano grande, para a página pública. O tamanho e o corte vêm de quem o usa.
export function Pano({
	padrao,
	escala = 2,
}: {
	padrao: number;
	escala?: number;
}) {
	const id = useId();
	return (
		<svg className="block size-full" aria-hidden="true">
			<Trama id={id} padrao={padrao} escala={escala} />
			<rect width="100%" height="100%" fill={`url(#${id})`} />
		</svg>
	);
}

// Quanto de cada pano aparece em repouso. Alturas diferentes, como na loja.
const EM_REPOUSO = [64, 82, 56, 88, 60, 74];
const RECOLHIDO = 44;

// Os seis tecidos pendurados, na tela de entrada. Enquanto a pessoa digita o
// código, cada número solta um deles até embaixo.
export function Panos({ soltos }: { soltos?: number }) {
	return (
		<div
			className="grid size-full grid-cols-6 gap-2 overflow-hidden lg:gap-3"
			aria-hidden="true"
		>
			{EM_REPOUSO.map((altura, padrao) => {
				const visivel =
					soltos === undefined ? altura : padrao < soltos ? 100 : RECOLHIDO;
				return (
					<div
						key={altura}
						className="pano-pendurado min-h-0"
						style={{ animationDelay: `${padrao * 70}ms` }}
					>
						<div
							className="picotado h-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
							style={{ transform: `translateY(${visivel - 100}%)` }}
						>
							<Pano padrao={padrao} />
						</div>
					</div>
				);
			})}
		</div>
	);
}

// Trabalho sem fim previsto: o tecido corre pela faixa até a imagem chegar.
export function FaixaEmTrabalho({
	padrao,
	rotulo,
	className = "h-9",
}: {
	padrao: number;
	rotulo: string;
	className?: string;
}) {
	const id = useId();
	// Um número inteiro de repetições da trama, para a volta não ter emenda.
	const volta = TRAMAS[padrao % TRAMAS.length].largura * 5;
	return (
		<div
			role="progressbar"
			aria-label={rotulo}
			className={`w-full overflow-hidden ${className}`}
		>
			<svg
				className="tecido-correndo block h-full"
				style={
					{
						width: `calc(100% + ${volta}px)`,
						"--volta": `${volta}px`,
					} as CSSProperties
				}
				aria-hidden="true"
			>
				<Trama id={id} padrao={padrao} />
				<rect width="100%" height="100%" fill={`url(#${id})`} />
			</svg>
		</div>
	);
}

// O tecido se estica conforme o volume da voz.
export function FaixaDeVoz({
	padrao,
	nivel,
}: {
	padrao: number;
	nivel: number;
}) {
	const id = useId();
	return (
		<div className="h-9 w-full overflow-hidden bg-tinta/70" aria-hidden="true">
			<svg
				className="block h-full w-full transition-[clip-path] duration-100 ease-out"
				style={{ clipPath: `inset(0 ${100 - Math.round(nivel * 100)}% 0 0)` }}
				aria-hidden="true"
			>
				<Trama id={id} padrao={padrao} />
				<rect width="100%" height="100%" fill={`url(#${id})`} />
			</svg>
		</div>
	);
}

// O tecido do ambiente se desenrola conforme a foto é enviada.
export function FaixaDeEnvio({
	padrao,
	fracao,
	rotulo,
}: {
	padrao: number;
	fracao: number;
	rotulo: string;
}) {
	const id = useId();
	const porcento = Math.round(fracao * 100);
	return (
		<div
			role="progressbar"
			aria-label={rotulo}
			aria-valuemin={0}
			aria-valuemax={100}
			aria-valuenow={porcento}
			className="h-9 w-full overflow-hidden bg-tinta/70"
		>
			<svg
				className="block h-full w-full transition-[clip-path] duration-300 ease-out"
				style={{ clipPath: `inset(0 ${100 - porcento}% 0 0)` }}
				aria-hidden="true"
			>
				<Trama id={id} padrao={padrao} />
				<rect width="100%" height="100%" fill={`url(#${id})`} />
			</svg>
		</div>
	);
}
