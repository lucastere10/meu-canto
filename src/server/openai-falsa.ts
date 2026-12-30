// Imita a edição de imagens da OpenAI para os testes, sem custo.
type Corpo = {
	model: string;
	prompt: string;
	images: { image_url: string }[];
	n: number;
	size: string;
	store: boolean;
};

type Resposta = { status: number; code?: string; type?: string };

type CorpoDeTexto = {
	model: string;
	instructions: string;
	input: { role: string; content: unknown }[];
	text: { format: { name: string } };
	store: boolean;
};

function responderTexto(corpo: CorpoDeTexto) {
	const conteudo =
		corpo.text.format.name === "estilo"
			? {
					nome: "Praia clara",
					descricao:
						"Tons de areia e branco, linho, madeira clara e luz quente.",
				}
			: {
					resposta:
						"A sala já tem uma boa luz da janela e um sofá grande. Dá para deixar tudo mais acolhedor com tecidos e plantas, sem trocar os móveis.",
					ideias: [
						{
							titulo: "Tapete e manta",
							pedido:
								"Coloque um tapete grande bege na frente do sofá e uma manta de tricô creme no encosto.",
						},
						{
							titulo: "Canto verde",
							pedido:
								"Coloque uma planta alta em vaso de barro no chão, ao lado da janela.",
						},
						{
							titulo: "Parede verde-clara",
							pedido:
								"Pinte a parede atrás do sofá de verde-claro com acabamento fosco.",
						},
						{
							titulo: "Luz quente",
							pedido:
								"Coloque um abajur de tecido cru com luz amarela na mesa ao lado do sofá.",
						},
					],
				};
	return Response.json({
		status: "completed",
		output: [
			{
				type: "message",
				content: [{ type: "output_text", text: JSON.stringify(conteudo) }],
			},
		],
		usage: {
			input_tokens: 1000,
			input_tokens_details: { cached_tokens: 200 },
			output_tokens: 300,
		},
	});
}

export function criarOpenAIFalsa(porta = 0) {
	const pedidos: Corpo[] = [];
	const conversas: CorpoDeTexto[] = [];
	const ditados: FormData[] = [];
	const situacao = {
		demora: 0,
		falhas: [] as Resposta[],
		fala: "Quero uma parede verde-clara e um tapete bege.",
	};

	const servidor = Bun.serve({
		port: porta,
		idleTimeout: 60,
		async fetch(request) {
			const { pathname } = new URL(request.url);
			const ehTexto = pathname.endsWith("/responses");
			const ehFala = pathname.endsWith("/audio/transcriptions");
			const recebido = ehFala ? null : await request.json();
			if (ehFala) ditados.push(await request.formData());
			else if (ehTexto) conversas.push(recebido);
			else pedidos.push(recebido);
			await Bun.sleep(situacao.demora);

			const falha = situacao.falhas.shift();
			if (falha) {
				const { status, code = null, type = null } = falha;
				return Response.json(
					{ error: { code, type, message: "falha simulada" } },
					{ status },
				);
			}

			if (ehTexto) return responderTexto(recebido);
			if (ehFala) {
				return Response.json({
					text: situacao.fala,
					languages: [{ code: "pt" }],
					usage: { type: "duration", seconds: 4 },
				});
			}

			const corpo = recebido as Corpo;
			const [largura, altura] = corpo.size.split("x").map(Number);
			const entrada = Buffer.from(
				corpo.images[0].image_url.split(",")[1],
				"base64",
			);
			const data = await Promise.all(
				Array.from({ length: corpo.n }, async (_, i) => ({
					b64_json: await new Bun.Image(entrada)
						.resize(largura, altura, { fit: "fill" })
						.modulate({ saturation: i % 2 ? 0.2 : 2.4, brightness: 1.05 })
						.jpeg({ quality: 85 })
						.toBase64(),
				})),
			);
			return Response.json({
				data,
				usage: {
					output_tokens: 1000 * corpo.n,
					input_tokens_details: { image_tokens: 500, text_tokens: 200 },
				},
			});
		},
	});

	return {
		pedidos,
		conversas,
		ditados,
		situacao,
		encerrar: () => servidor.stop(true),
		config: {
			OPENAI_API_KEY: "teste",
			OPENAI_BASE_URL: `http://localhost:${servidor.port}`,
		},
	};
}
