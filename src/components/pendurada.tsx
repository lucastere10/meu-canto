import type { ReactNode } from "react";

// Uma foto pendurada como amostra de tecido, picotada embaixo. Quem a envolve é um
// "group" com "overflow-hidden", e a escolhida fica mais comprida, como os panos
// da página pública.
export function Pendurada({ children }: { children: ReactNode }) {
	return (
		<span className="picotado absolute inset-0 block -translate-y-4 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-2 group-has-checked:translate-y-0">
			{children}
		</span>
	);
}
