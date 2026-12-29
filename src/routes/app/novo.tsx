import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { FormularioDeNome } from "../../components/formulario-de-nome";
import { Tela, Voltar } from "../../components/tela";
import { consultaAmbientes, criarAmbienteFn } from "../../lib/ambientes";

export const Route = createFileRoute("/app/novo")({
	loader: ({ context }) => context.queryClient.fetchQuery(consultaAmbientes),
	head: () => ({ meta: [{ title: "Novo ambiente | Meu Canto" }] }),
	component: NovoAmbiente,
});

const SUGESTOES = [
	"Sala",
	"Quarto",
	"Cozinha",
	"Banheiro",
	"Varanda",
	"Escritório",
];

function NovoAmbiente() {
	const { data: ambientes } = useSuspenseQuery(consultaAmbientes);
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const criar = useServerFn(criarAmbienteFn);
	const sugestoes = SUGESTOES.filter(
		(nome) => !ambientes.some((ambiente) => ambiente.nome === nome),
	);

	return (
		<Tela estreita topo={<Voltar to="/app">Seus ambientes</Voltar>}>
			<h1 className="mt-4 mb-6 text-[2.125rem]">Novo ambiente</h1>
			<FormularioDeNome
				rotulo="Como você chama este lugar da casa?"
				acao={{ parado: "Criar ambiente", ocupado: "Criando..." }}
				aoEnviar={async (nome) => {
					const { id } = await criar({ data: { nome } });
					await queryClient.invalidateQueries({ queryKey: ["ambientes"] });
					await navigate({
						to: "/app/ambientes/$ambienteId",
						params: { ambienteId: id },
						replace: true,
					});
				}}
				sugestoes={(escolher, atual) => (
					<fieldset className="flex flex-wrap gap-2.5">
						<legend className="mb-2.5 text-linha-suave">
							Ou toque em um destes
						</legend>
						{sugestoes.map((nome) => (
							<button
								key={nome}
								type="button"
								aria-pressed={atual === nome}
								onClick={() => escolher(nome)}
								className="min-h-12 rounded-canto bg-feltro px-4 font-semibold transition-colors duration-150 hover:bg-feltro-claro aria-pressed:bg-linha aria-pressed:text-tinta"
							>
								{nome}
							</button>
						))}
					</fieldset>
				)}
			/>
		</Tela>
	);
}
