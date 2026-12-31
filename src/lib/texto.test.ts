import { expect, test } from "bun:test";
import { escreverPedido } from "./texto";

test("ideias marcadas juntas viram uma frase", () => {
	expect(escreverPedido("Parede verde + Caminho de linho + Cestos")).toBe(
		"Parede verde, caminho de linho e cestos",
	);
	expect(escreverPedido("Tapete macio + Luz quente")).toBe(
		"Tapete macio e luz quente",
	);
});

test("um pedido escrito à mão não muda", () => {
	expect(escreverPedido("Mais aconchegante. Manter madeira.")).toBe(
		"Mais aconchegante. Manter madeira.",
	);
});
