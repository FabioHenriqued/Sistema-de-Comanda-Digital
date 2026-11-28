import "./layout.js";
import { ApiError } from "./api.js";
import { exibirDataPedido } from "./datas-pedido.js";
import { createButton, createCard, createEmptyState, createSearchField, createStatus, showMessage } from "./components.js";
import { listarPedidosEmAberto } from "./pedidos-api.js";
import { formatarMesa } from "./pedidos.js";

const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

function filtrarPorMesa(pedidos, termo) {
  const numero = termo.trim().replace(/^0+(?=[0-9])/, "");
  return pedidos.filter(({ numeroMesa }) => String(numeroMesa).startsWith(numero));
}

function criarCartao(pedido) {
  const link = document.createElement("a");
  const destino = new URL("./detalhes-pedido.html", window.location.href);
  destino.searchParams.set("pedidoApi", pedido.id);
  link.href = destino.href;
  link.className = "open-order";
  link.innerHTML = `
    <div class="open-order__heading"><h2></h2></div>
    <dl class="open-order__facts">
      <div><dt>Abertura</dt><dd data-abertura></dd></div>
      <div><dt>Itens</dt><dd data-items></dd></div>
      <div><dt>Total parcial</dt><dd class="open-order__total"></dd></div>
      <div data-responsavel><dt>Responsável</dt><dd></dd></div>
    </dl>
    <span class="open-order__details">Ver detalhes <span aria-hidden="true">→</span></span>
  `;

  link.querySelector("h2").textContent = formatarMesa(pedido.numeroMesa);
  exibirDataPedido(link.querySelector("[data-abertura]"), pedido.horaAbertura);
  link.querySelector(".open-order__heading").append(createStatus("Em aberto", "success"));
  const responsavel = link.querySelector("[data-responsavel]");
  if (pedido.nomeResponsavel) {
    responsavel.querySelector("dd").textContent = pedido.nomeResponsavel;
  } else {
    responsavel.remove();
  }
  link.querySelector("[data-items]").textContent = pedido.quantidadeTotal;
  link.querySelector(".open-order__total").textContent = moeda.format(pedido.valorTotal);

  const item = document.createElement("li");
  item.append(createCard(link));
  return item;
}

function mensagemDeFalha(erro) {
  if (erro instanceof ApiError) {
    if (erro.status === null || erro.status === 401) return erro.message;
    if (erro.status === 403) return "Acesso aos pedidos negado. Se necessário, saia e entre novamente.";
  }
  return "Não foi possível carregar os pedidos.";
}

async function iniciarListagem() {
  const pesquisa = document.querySelector("#pesquisa-pedidos");
  const lista = document.querySelector("#lista-pedidos");
  const estado = document.querySelector("#estado-pedidos");
  const url = new URL(window.location.href);
  const confirmacoes = [
    ["pedidoCriado", "Pedido criado com sucesso"],
    ["pedidoAtualizado", "Pedido atualizado com sucesso"],
    ["pedidoFinalizado", "Pedido finalizado com sucesso."],
    ["pedidoExcluido", "Pedido excluído com sucesso."],
  ];
  const confirmacao = confirmacoes.find(([chave]) => url.searchParams.get(chave) === "1");
  if (confirmacao) {
    const mensagem = confirmacao[0] === "pedidoCriado"
      ? (url.searchParams.get("valoresAtualizados") === "1"
        ? "Pedido criado com sucesso. Confira na lista o total calculado pelo servidor."
        : "Pedido criado com sucesso.")
      : confirmacao[1];
    showMessage(document.querySelector("#confirmacao-pedido"), mensagem);
    url.searchParams.delete("valoresAtualizados");
    url.searchParams.delete(confirmacao[0]);
    history.replaceState(history.state, "", url);
  }

  let pedidos = [];

  const { field, input } = createSearchField("Pesquisar pelo número da mesa", {
    name: "mesa", placeholder: "Ex.: 03",
  });
  input.inputMode = "numeric";
  input.setAttribute("aria-controls", lista.id);
  pesquisa.append(field);

  function atualizarLista() {
    const resultados = filtrarPorMesa(pedidos, input.value);
    lista.hidden = resultados.length === 0;
    lista.replaceChildren(...resultados.map(criarCartao));

    if (resultados.length) {
      estado.replaceChildren();
      return;
    }

    const mensagem = pedidos.length
      ? "Nenhum pedido encontrado para o número de mesa informado"
      : "Nenhum pedido em aberto no momento.";
    estado.replaceChildren(createCard(createEmptyState(mensagem)));
  }

  input.addEventListener("input", atualizarLista);
  async function carregarLista() {
    input.disabled = true;
    lista.hidden = true;
    lista.setAttribute("aria-busy", "true");
    estado.classList.remove("message--error");
    estado.textContent = "Carregando pedidos…";
    try {
      pedidos = await listarPedidosEmAberto();
      input.disabled = false;
      atualizarLista();
    } catch (erro) {
      pedidos = [];
      lista.replaceChildren();
      showMessage(estado, mensagemDeFalha(erro), "error");
      estado.append(createButton("Tentar novamente", { variant: "secondary", onClick: carregarLista }));
    } finally {
      lista.removeAttribute("aria-busy");
    }
  }

  window.addEventListener("pageshow", (evento) => {
    if (evento.persisted && !document.body.hidden) carregarLista();
  });
  await carregarLista();
}

if (!document.body.hidden) iniciarListagem();
