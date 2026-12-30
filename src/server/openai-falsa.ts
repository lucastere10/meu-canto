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

export function criarOpenAIFalsa(porta = 0) {
	const pedidos: Corpo[] = [];
	const situacao = { demora: 0, falhas: [] as Resposta[] };

	const servidor = Bun.serve({
		port: porta,
		idleTimeout: 60,
		async fetch(request) {
			const corpo = (await request.json()) as Corpo;
			pedidos.push(corpo);
			await Bun.sleep(situacao.demora);

			const falha = situacao.falhas.shift();
			if (falha) {
				const { status, code = null, type = null } = falha;
				return Response.json(
					{ error: { code, type, message: "falha simulada" } },
					{ status },
				);
			}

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
		situacao,
		encerrar: () => servidor.stop(true),
		config: {
			OPENAI_API_KEY: "teste",
			OPENAI_BASE_URL: `http://localhost:${servidor.port}`,
		},
	};
}
