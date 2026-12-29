// Imita o necessário de um S3 para os testes, sem conferir assinaturas.
export function criarS3Falso(porta = 0) {
	const objetos = new Map<string, Uint8Array<ArrayBuffer>>();
	const cors = {
		"access-control-allow-origin": "*",
		"access-control-allow-headers": "*",
		"access-control-allow-methods": "GET, PUT, HEAD, DELETE",
	};
	const servidor = Bun.serve({
		port: porta,
		async fetch(pedido) {
			const caminho = decodeURIComponent(new URL(pedido.url).pathname);
			if (pedido.method === "OPTIONS") {
				return new Response(null, { status: 204, headers: cors });
			}
			if (pedido.method === "PUT") {
				objetos.set(caminho, new Uint8Array(await pedido.arrayBuffer()));
				return new Response(null, { headers: { ...cors, etag: '"falso"' } });
			}
			if (pedido.method === "DELETE") {
				objetos.delete(caminho);
				return new Response(null, { status: 204, headers: cors });
			}
			const objeto = objetos.get(caminho);
			if (!objeto) return new Response(null, { status: 404, headers: cors });
			const faixa = pedido.headers.get("range")?.match(/bytes=(\d+)-(\d*)/);
			const corpo = faixa
				? objeto.slice(
						Number(faixa[1]),
						faixa[2] ? Number(faixa[2]) + 1 : undefined,
					)
				: objeto;
			return new Response(pedido.method === "HEAD" ? null : corpo, {
				status: faixa ? 206 : 200,
				headers: {
					...cors,
					etag: '"falso"',
					"last-modified": new Date().toUTCString(),
					"content-type": "image/jpeg",
					"content-length": String(corpo.length),
				},
			});
		},
	});
	return {
		objetos,
		encerrar: () => servidor.stop(true),
		config: {
			AWS_ENDPOINT_URL_S3: `http://localhost:${servidor.port}`,
			AWS_REGION: "us-east-2",
			AWS_ACCESS_KEY_ID: "teste",
			AWS_SECRET_ACCESS_KEY: "teste",
			BUCKET_FOTOS: "fotos",
		},
	};
}
