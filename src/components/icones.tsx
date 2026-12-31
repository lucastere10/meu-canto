import type { ReactNode } from "react";

function Icone({ children }: { children: ReactNode }) {
	return (
		<svg
			viewBox="0 0 24 24"
			className="size-7 shrink-0"
			fill="none"
			stroke="currentColor"
			strokeWidth="2"
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
		>
			{children}
		</svg>
	);
}

export const IconeCamera = () => (
	<Icone>
		<path d="M4 8h3.5L9 5.5h6L16.5 8H20a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" />
		<circle cx="12" cy="13" r="3.5" />
	</Icone>
);

export const IconeGaleria = () => (
	<Icone>
		<rect x="3" y="5" width="18" height="14" rx="1" />
		<circle cx="8.5" cy="10" r="1.5" />
		<path d="m4 18 5.5-4.5 3 2.5 3.5-3.5 5 4.5" />
	</Icone>
);

export const IconeCoracao = ({ cheio = false }: { cheio?: boolean }) => (
	<Icone>
		<path
			fill={cheio ? "currentColor" : "none"}
			d="M12 20s-7.5-4.6-9-9.2C2 7.5 4.2 5 7 5c2 0 3.7 1.1 5 3 1.3-1.9 3-3 5-3 2.8 0 5 2.5 4 5.8C19.5 15.4 12 20 12 20Z"
		/>
	</Icone>
);

export const IconeCompartilhar = () => (
	<Icone>
		<circle cx="6" cy="12" r="2.5" />
		<circle cx="17.5" cy="5.5" r="2.5" />
		<circle cx="17.5" cy="18.5" r="2.5" />
		<path d="m8.2 10.8 7-4M8.2 13.2l7 4" />
	</Icone>
);

export const IconeBaixar = () => (
	<Icone>
		<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" />
	</Icone>
);

export const IconeConversa = () => (
	<Icone>
		<path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-8l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z" />
		<path d="M7.5 9.5h9M7.5 13h5.5" />
	</Icone>
);

export const IconeEstilo = () => (
	<Icone>
		<rect x="4" y="4" width="16" height="16" rx="1" />
		<path d="M4 9.5c2.7-2.5 5.3 2.5 8 0s5.3 2.5 8 0M4 15c2.7-2.5 5.3 2.5 8 0s5.3 2.5 8 0" />
	</Icone>
);

// Duas setas em arco, uma apontando para a outra.
export const IconeTrocar = () => (
	<Icone>
		<path d="M4 11a8 8 0 0 1 14-4.5L20.5 9M20.5 4v5h-5" />
		<path d="M20 13a8 8 0 0 1-14 4.5L3.5 15M3.5 20v-5h5" />
	</Icone>
);

export const IconeMicrofone = () => (
	<Icone>
		<rect x="9" y="3" width="6" height="11" rx="3" />
		<path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6" />
	</Icone>
);

export const IconeMarcado = ({ marcado }: { marcado: boolean }) => (
	<Icone>
		<rect x="4" y="4" width="16" height="16" rx="1" />
		{marcado && <path d="m8 12.2 3 3 5.2-6" />}
	</Icone>
);

export const IconeVoltar = () => (
	<Icone>
		<path d="M19 12H5M11 6l-6 6 6 6" />
	</Icone>
);
