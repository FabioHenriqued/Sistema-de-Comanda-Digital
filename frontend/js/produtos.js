import { ApiError } from "./api.js";
import { requestAuthenticated } from "./auth.js";
import { validarProduto } from "./validacao-produto.js";

const endpoint = "/api/produto";

function converterProduto(produto) {
  if (!Number.isInteger(produto?.id) || typeof produto.nome !== "string"
    || !Number.isFinite(produto.valorUnitario)) {
    throw new ApiError("Resposta inesperada ao carregar os produtos.");
  }
  return { id: produto.id, nome: produto.nome, valorUnitario: produto.valorUnitario };
}

export async function listarProdutosAtivos() {
  const produtos = await requestAuthenticated(endpoint);
  if (!Array.isArray(produtos)) throw new ApiError("Resposta inesperada ao carregar os produtos.");
  return produtos.map(converterProduto);
}

export async function salvarProduto({ nome, preco }, id) {
  const { erros, dados } = validarProduto(nome, preco);
  if (erros.nome || erros.preco) throw new Error("Dados do produto inválidos.");

  return requestAuthenticated(id === undefined ? endpoint : `${endpoint}/${id}`, {
    method: id === undefined ? "POST" : "PUT",
    json: { nome: dados.nome, precoUnitario: dados.precoUnitarioCentavos / 100 },
  });
}

export function excluirProduto(id) {
  return requestAuthenticated(`${endpoint}/${id}`, { method: "DELETE" });
}
