import { z } from "zod";
import { medir } from "./registro.server";

export const VERSOES = ["original", "miniatura"] as const;
export type Versao = (typeof VERSOES)[number];

// O celular envia a foto já reduzida; bem acima disso, algo está errado.
export const TAMANHO_MAXIMO = 6 * 1024 * 1024;
const VALIDADE_DO_ENVIO_EM_SEGUNDOS = 10 * 60;

// Os nomes AWS_* são os que o painel do Neon entrega prontos para copiar.
const esquema = z.object({
	AWS_ENDPOINT_URL_S3: z.url({ protocol: /^https?$/ }),
	AWS_REGION: z.string().min(1),
	AWS_ACCESS_KEY_ID: z.string().min(1),
	AWS_SECRET_ACCESS_KEY: z.string().min(1),
	BUCKET_FOTOS: z.string().min(1),
});

export type ConfigArmazenamento = z.output<typeof esquema>;

export function lerConfigArmazenamento(
	origem: Record<string, string | undefined>,
): ConfigArmazenamento {
	const resultado = esquema.safeParse(origem);
	if (resultado.success) return resultado.data;
	const campos = resultado.error.issues.map((issue) => issue.path.join("."));
	throw new Error(
		`Armazenamento de fotos sem configuração. Confira no .env: ${campos.join(", ")}`,
	);
}

export function criarArmazenamento(config: ConfigArmazenamento) {
	const s3 = new Bun.S3Client({
		endpoint: config.AWS_ENDPOINT_URL_S3,
		region: config.AWS_REGION,
		accessKeyId: config.AWS_ACCESS_KEY_ID,
		secretAccessKey: config.AWS_SECRET_ACCESS_KEY,
		bucket: config.BUCKET_FOTOS,
	});

	// O dono faz parte do endereço: ninguém chega à foto de outra pessoa,
	// nem conhecendo o identificador dela.
	const chave = (usuarioId: string, imagemId: string, versao: Versao) =>
		`${usuarioId}/${imagemId}/${versao}.jpg`;

	return {
		urlDeEnvio(usuarioId: string, imagemId: string, versao: Versao) {
			return s3.presign(chave(usuarioId, imagemId, versao), {
				method: "PUT",
				expiresIn: VALIDADE_DO_ENVIO_EM_SEGUNDOS,
			});
		},

		async ehJpegValido(usuarioId: string, imagemId: string, versao: Versao) {
			return medir("bucket", "conferir", async () => {
				const arquivo = s3.file(chave(usuarioId, imagemId, versao));
				if (!(await arquivo.exists())) return false;
				const { size } = await arquivo.stat();
				if (size === 0 || size > TAMANHO_MAXIMO) return false;
				const inicio = new Uint8Array(await arquivo.slice(0, 3).arrayBuffer());
				return inicio[0] === 0xff && inicio[1] === 0xd8 && inicio[2] === 0xff;
			});
		},

		async abrir(usuarioId: string, imagemId: string, versao: Versao) {
			return medir("bucket", "abrir", async () => {
				const arquivo = s3.file(chave(usuarioId, imagemId, versao));
				return (await arquivo.exists()) ? arquivo.stream() : null;
			});
		},

		ler(usuarioId: string, imagemId: string, versao: Versao) {
			return medir("bucket", "ler", () =>
				s3.file(chave(usuarioId, imagemId, versao)).bytes(),
			);
		},

		async salvar(
			usuarioId: string,
			imagemId: string,
			arquivos: Record<Versao, Uint8Array>,
		) {
			await medir("bucket", "salvar", () =>
				Promise.all(
					VERSOES.map((versao) =>
						s3.write(chave(usuarioId, imagemId, versao), arquivos[versao], {
							type: "image/jpeg",
						}),
					),
				),
			);
		},

		async apagar(usuarioId: string, imagemIds: string[]) {
			await medir("bucket", "apagar", () =>
				Promise.all(
					imagemIds.flatMap((imagemId) =>
						VERSOES.map((versao) =>
							s3.delete(chave(usuarioId, imagemId, versao)),
						),
					),
				),
			);
		},
	};
}

export type Armazenamento = ReturnType<typeof criarArmazenamento>;

let armazenamento: Armazenamento | undefined;

export function obterArmazenamento(): Armazenamento {
	armazenamento ??= criarArmazenamento(lerConfigArmazenamento(process.env));
	return armazenamento;
}
