import { ApiError } from "./api.js";
import { requestAuthenticated } from "./auth.js";
import { ErroValidacaoPedido, validarNovoPedido } from "./validacao-pedido.js";

const endpoint = "/api/pedido";
export const MAXIMO_INTEIRO_PEDIDO = 2_147_483_647;

function versaoValida(versao) {
  return Number.isSafeInteger(versao) && versao >= 0;
}

function cabecalhoVersao(versao) {
  if (!versaoValida(versao)) throw new ErroValidacaoPedido("Versão do pedido inválida.");
  return { "X-Pedido-Versao": String(versao) };
}

export function prepararCriacaoPedido(mesa, quantidades) {
  const numeroMesa = validarNovoPedido(mesa, quantidades);
  if (numeroMesa > MAXIMO_INTEIRO_PEDIDO) {
    throw new ErroValidacaoPedido("Informe um número de mesa válido.", "mesa");
  }

  const itens = Array.from(quantidades, ([produtoId, quantidade]) => {
    if (!Number.isInteger(produtoId) || produtoId < 1 || produtoId > MAXIMO_INTEIRO_PEDIDO) {
      throw new ErroValidacaoPedido("Um produto selecionado é inválido.", "produtos");
    }
    if (quantidade > MAXIMO_INTEIRO_PEDIDO) {
      throw new ErroValidacaoPedido("A quantidade ultrapassa o limite aceito pelo servidor.", "produtos");
    }
    return { produtoId, quantidade };
  });
  return { numeroMesa, itens };
}

export async function criarPedido({ numeroMesa, itens }) {
  const pedido = await requestAuthenticated(endpoint, {
    method: "POST",
    json: { numeroMesa, itens },
  });

  if (!Number.isSafeInteger(pedido?.pedidoId) || pedido.pedidoId < 1 || !versaoValida(pedido.versao)
    || pedido.status !== "EM_ABERTO" || !Number.isFinite(pedido.valorTotal)
    || !Array.isArray(pedido.itens) || pedido.itens.length !== itens.length
    || pedido.itens.some((item) => !Number.isInteger(item?.produtoId) || !Number.isFinite(item.precoUnitario))) {
    throw new ApiError("O servidor retornou uma confirmação de pedido inválida.");
  }
  return pedido;
}

function respostaInvalida() {
  return new ApiError("O servidor retornou dados de pedidos incompletos ou inválidos.");
}

function resumirPedido(pedido) {
  if (!Number.isSafeInteger(pedido.pedidoId) || pedido.pedidoId < 1 || !versaoValida(pedido.versao)
    || !Number.isSafeInteger(pedido.numeroMesa) || pedido.numeroMesa < 1
    || !Number.isFinite(pedido.valorTotal) || pedido.valorTotal < 0
    || !Array.isArray(pedido.itens) || !pedido.itens.length) {
    throw respostaInvalida();
  }

  const quantidadeTotal = pedido.itens.reduce((total, item) => {
    if (!Number.isSafeInteger(item?.quantidade) || item.quantidade < 1) {
      throw respostaInvalida();
    }
    return total + item.quantidade;
  }, 0);
  if (!Number.isSafeInteger(quantidadeTotal)) throw respostaInvalida();

  return {
    id: pedido.pedidoId,
    versao: pedido.versao,
    numeroMesa: pedido.numeroMesa,
    horaAbertura: pedido.horaAbertura,
    valorTotal: pedido.valorTotal,
    quantidadeTotal,
    nomeResponsavel: typeof pedido.nomeUsuario === "string" ? pedido.nomeUsuario.trim() : "",
  };
}

export async function listarPedidosEmAberto() {
  const pedidos = await consultarPedidos();

  return pedidos.filter((pedido) => {
    if (!["EM_ABERTO", "FINALIZADO"].includes(pedido?.status)) throw respostaInvalida();
    return pedido.status === "EM_ABERTO";
  }).map(resumirPedido);
}

async function consultarPedidos() {
  const pedidos = await requestAuthenticated(endpoint);
  if (!Array.isArray(pedidos)) throw respostaInvalida();
  return pedidos;
}

function detalhesDoPedido(pedido, status = "EM_ABERTO") {
  resumirPedido(pedido);
  if (pedido.status !== status || pedido.itens.some((item) =>
    !Number.isInteger(item.itemId) || item.itemId < 1
    || !Number.isInteger(item.produtoId) || item.produtoId < 1 || item.quantidade > MAXIMO_INTEIRO_PEDIDO
    || typeof item.nomeProduto !== "string" || !Number.isFinite(item.precoUnitario) || item.precoUnitario < 0
    || !Number.isSafeInteger(Math.round(item.precoUnitario * 100)))) {
    throw respostaInvalida();
  }
  return pedido;
}

function validarIdPedido(id) {
  if (!Number.isInteger(id) || id < 1 || id > MAXIMO_INTEIRO_PEDIDO) {
    throw new ErroValidacaoPedido("Identificador do pedido inválido.");
  }
}

export async function obterPedidoEmAberto(id) {
  validarIdPedido(id);
  const pedidos = await consultarPedidos();
  const pedido = pedidos.find((item) => item?.pedidoId === id && item.status === "EM_ABERTO");
  return pedido ? detalhesDoPedido(pedido) : null;
}

export async function excluirPedido(id, versao) {
  validarIdPedido(id);
  await requestAuthenticated(`${endpoint}/${id}`, { method: "DELETE", headers: cabecalhoVersao(versao) });
}

export async function finalizarPedido(id, versao) {
  validarIdPedido(id);
  const pedido = await requestAuthenticated(`${endpoint}/${id}/finalizar`, {
    method: "PATCH", headers: cabecalhoVersao(versao),
  });
  if (pedido?.pedidoId !== id) throw respostaInvalida();
  return detalhesDoPedido(pedido, "FINALIZADO");
}

export async function atualizarPedidoEmAberto(id, versao, itens) {
  validarIdPedido(id);
  const pedido = await requestAuthenticated(`${endpoint}/${id}`, {
    method: "PUT",
    headers: cabecalhoVersao(versao),
    json: { itens: itens.map(({ produtoId, quantidade, itemId }) => ({ produtoId, quantidade, itemId })) },
  });
  if (pedido?.pedidoId !== id) throw respostaInvalida();
  return detalhesDoPedido(pedido);
}
