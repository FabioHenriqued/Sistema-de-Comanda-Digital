import assert from "node:assert/strict";
import { montarItemEdicao, revisarPrecosDeNovosItens } from "../js/itens-edicao.js";
import { calcularTotais } from "../js/pedidos.js";

const registrado = montarItemEdicao(1, "Hambúrguer", 3, 15, 42);
const novo = montarItemEdicao(2, "Refrigerante", 1, 5.5);
const ativos = [{ id: 1, nome: "Hambúrguer", valorUnitario: 18 }, { id: 2, nome: "Refrigerante", valorUnitario: 6 }];
const revisados = revisarPrecosDeNovosItens([registrado, novo], ativos);
assert.equal(revisados[0], registrado);
assert.equal(revisados[1].precoUnitario, 6);
assert.deepEqual(calcularTotais({ itens: revisados }).itens.map(({ subtotalCentavos }) => subtotalCentavos), [4500, 600]);
assert.equal(calcularTotais({ itens: revisados }).totalParcialCentavos, 5100);

assert.equal(revisarPrecosDeNovosItens([registrado], [ativos[1]])[0], registrado);
assert.throws(() => revisarPrecosDeNovosItens([novo], [ativos[0]]), /indisponível/);
const parcelas = [montarItemEdicao(3, "Adicional", 3, 0.10), montarItemEdicao(4, "Molho", 2, 0.20)];
assert.equal(calcularTotais({ itens: parcelas }).totalParcialCentavos, 70);
