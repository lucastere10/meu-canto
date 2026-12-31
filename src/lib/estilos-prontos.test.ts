import { expect, test } from "bun:test";
import { TAMANHO_DA_DESCRICAO, TAMANHO_DO_NOME_DO_ESTILO } from "./estilos";
import { ESTILOS_PRONTOS, prontosSemRepetir } from "./estilos-prontos";

test("os prontos cabem no formulário, para dar para personalizar", () => {
	for (const { nome, descricao } of ESTILOS_PRONTOS) {
		expect(nome.length).toBeLessThanOrEqual(TAMANHO_DO_NOME_DO_ESTILO);
		expect(descricao.length).toBeLessThanOrEqual(TAMANHO_DA_DESCRICAO);
	}
});

test("a versão da pessoa fica no lugar do pronto de mesmo nome", () => {
	expect(prontosSemRepetir([])).toHaveLength(ESTILOS_PRONTOS.length);
	const nomes = prontosSemRepetir([{ nome: " INDUSTRIAL" }]).map((p) => p.nome);
	expect(nomes).not.toContain("Industrial");
	expect(nomes).toHaveLength(ESTILOS_PRONTOS.length - 1);
});
