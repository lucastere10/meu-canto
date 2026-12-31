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
		// Quantos blocos de som a conexão ao vivo aguenta antes de cair.
		caiApos: Number.POSITIVE_INFINITY,
	};
	const aoVivo = { sessoes: [] as unknown[], blocos: 0 };

	const servidor = Bun.serve<{ blocos: number }>({
		port: porta,
		idleTimeout: 60,
		websocket: {
			// Uma palavra a cada 3 blocos de 100 ms, como quem fala.
			message(ws, dados) {
				const { type } = JSON.parse(String(dados));
				const palavras = situacao.fala.split(/(?= )/);
				const enviar = (evento: string, resto: object) =>
					ws.send(
						JSON.stringify({
							type: `conversation.item.input_audio_transcription.${evento}`,
							item_id: "item_1",
							...resto,
						}),
					);
				if (type === "input_audio_buffer.append") {
					aoVivo.blocos++;
					const n = ws.data.blocos++;
					if (ws.data.blocos > situacao.caiApos) ws.terminate();
					else if (n % 3 === 0 && palavras[n / 3]) {
						enviar("delta", { delta: palavras[n / 3] });
					}
				}
				if (type === "input_audio_buffer.commit") {
					enviar("completed", { transcript: situacao.fala });
				}
			},
		},
		async fetch(request, server) {
			const { pathname } = new URL(request.url);
			if (pathname.endsWith("/realtime")) {
				const [protocolo, chave] =
					request.headers.get("sec-websocket-protocol")?.split(", ") ?? [];
				if (chave !== "openai-insecure-api-key.ek_teste") {
					return new Response(null, { status: 401 });
				}
				server.upgrade(request, {
					data: { blocos: 0 },
					headers: { "sec-websocket-protocol": protocolo },
				});
				return;
			}
			const ehTexto = pathname.endsWith("/responses");
			const ehFala = pathname.endsWith("/audio/transcriptions");
			const ehAoVivo = pathname.endsWith("/client_secrets");
			const recebido = ehFala ? null : await request.json();
			if (ehFala) ditados.push(await request.formData());
			else if (ehAoVivo) aoVivo.sessoes.push(recebido);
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
			if (ehAoVivo) return Response.json({ value: "ek_teste" });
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
		aoVivo,
		situacao,
		encerrar: () => servidor.stop(true),
		config: {
			OPENAI_API_KEY: "teste",
			OPENAI_BASE_URL: `http://localhost:${servidor.port}`,
		},
	};
}
