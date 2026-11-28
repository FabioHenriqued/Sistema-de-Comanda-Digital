export function calcularTotais(pedido) {
  const itens = pedido.itens.map((item) => ({
    ...item,
    subtotalCentavos: item.quantidade * item.precoUnitarioCentavos,
  }));

  return {
    ...pedido,
    itens,
    quantidadeTotal: itens.reduce((total, item) => total + item.quantidade, 0),
    totalParcialCentavos: itens.reduce((total, item) => total + item.subtotalCentavos, 0),
  };
}

const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export function formatarMesa(numeroMesa) {
  return `Mesa ${String(numeroMesa).padStart(2, "0")}`;
}

export function formatarCentavos(centavos) {
  const fracao = centavos % 100;
  return moeda.formatToParts((centavos - fracao) / 100)
    .map(({ type, value }) => type === "fraction" ? String(fracao).padStart(2, "0") : value)
    .join("");
}
