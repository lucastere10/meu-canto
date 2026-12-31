import type { ComponentProps } from "react";
import {
	AreaDeTexto,
	AvisosDoDitado,
	BotaoDeDitar,
	PainelDoDitado,
} from "./ditado";

// Campo de texto longo que também aceita a fala.
export function CampoDeTexto({
	rotulo,
	...props
}: ComponentProps<typeof AreaDeTexto> & { id: string; rotulo: string }) {
	const { id, valor, maxLength, ditado } = props;
	const temTexto = Boolean(valor.trim());
	return (
		<div className="flex flex-col gap-1.5">
			<div className="flex flex-wrap items-center justify-between gap-x-4">
				<label htmlFor={id} className="text-xl">
					{rotulo}
				</label>
				{!ditado.ativo && <BotaoDeDitar ditado={ditado} temTexto={temTexto} />}
			</div>
			<AreaDeTexto {...props} />
			{valor.length >= maxLength && (
				<p className="text-aviso">
					O texto chegou ao tamanho máximo. Confira se o final está completo.
				</p>
			)}
			<AvisosDoDitado ditado={ditado} temTexto={temTexto} />
			{ditado.ativo && <PainelDoDitado ditado={ditado} />}
		</div>
	);
}
