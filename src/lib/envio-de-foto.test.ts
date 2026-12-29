import { expect, test } from "bun:test";
import { calcularTamanho } from "./envio-de-foto";

test("reduz pelo lado maior e nunca amplia", () => {
	expect(calcularTamanho(4000, 3000, 2048)).toEqual({
		largura: 2048,
		altura: 1536,
	});
	expect(calcularTamanho(3000, 4000, 2048)).toEqual({
		largura: 1536,
		altura: 2048,
	});
	expect(calcularTamanho(640, 480, 2048)).toEqual({
		largura: 640,
		altura: 480,
	});
});
