import type { ComponentProps } from "react";
import { estiloCampo } from "./botao";
import {
	AvisosDoDitado,
	BotaoDeDitar,
	PainelDoDitado,
	type useDitado,
} from "./ditado";

// Campo de texto longo que também aceita a fala.
export function CampoDeTexto({
	valor,
	aoMudar,
	maxLength,
	ditado,
	className = "",
	...props
}: Omit<ComponentProps<"textarea">, "value" | "onChange" | "maxLength"> & {
	valor: string;
	aoMudar: (valor: string) => void;
	maxLength: number;
	ditado: ReturnType<typeof useDitado>;
}) {
	const temTexto = Boolean(valor.trim());
	return (
		<>
			<textarea
				value={valor}
				onChange={(evento) => aoMudar(evento.target.value)}
				maxLength={maxLength}
				autoCapitalize="sentences"
				className={`${estiloCampo} field-sizing-content resize-none py-3.5 leading-normal ${className}`}
				{...props}
			/>
			{valor.length >= maxLength && (
				<p className="text-aviso">
					O texto chegou ao tamanho máximo. Confira se o final está completo.
				</p>
			)}
			<AvisosDoDitado ditado={ditado} temTexto={temTexto} />
			{ditado.ativo ? (
				<PainelDoDitado ditado={ditado} />
			) : (
				<BotaoDeDitar ditado={ditado} temTexto={temTexto} />
			)}
		</>
	);
}
