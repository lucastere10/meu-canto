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

export const IconeVoltar = () => (
	<Icone>
		<path d="M19 12H5M11 6l-6 6 6 6" />
	</Icone>
);
