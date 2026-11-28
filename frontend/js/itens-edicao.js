import { ErroValidacaoPedido } from "./validacao-pedido.js";

export function montarItemEdicao(produtoId, nome, quantidade, precoUnitario, itemId) {
  return {
    itemId, produtoId, nome, quantidade, precoUnitario,
    precoUnitarioCentavos: Math.round(precoUnitario * 100),
  };
}

export function revisarPrecosDeNovosItens(itens, produtos) {
  const ativos = new Map(produtos.map((produto) => [produto.id, produto]));
  return itens.map((item) => {
    if (item.itemId != null) return item;
    const produto = ativos.get(item.produtoId);
    if (!produto) throw new ErroValidacaoPedido(`O produto "${item.nome}" está indisponível. Remova-o do rascunho para prosseguir.`);
    return produto.valorUnitario === item.precoUnitario ? item
      : montarItemEdicao(produto.id, produto.nome, item.quantidade, produto.valorUnitario);
  });
}
