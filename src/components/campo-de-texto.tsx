import type { ComponentProps } from "react";
import {
	AreaDeTexto,
	AvisosDoDitado,
	BotaoDeDitar,
	PainelDoDitado,
} from "./ditado";

// Campo de texto longo que também aceita a fala.
export function CampoDeTexto(props: ComponentProps<typeof AreaDeTexto>) {
	const { valor, maxLength, ditado } = props;
	const temTexto = Boolean(valor.trim());
	return (
		<>
			<AreaDeTexto {...props} />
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
