import "./layout.js";
import { ApiError } from "./api.js";
import { createButton, showMessage } from "./components.js";
import { criarSeletorProdutos } from "./seletor-produtos.js";
import { criarPedido, MAXIMO_INTEIRO_PEDIDO, prepararCriacaoPedido } from "./pedidos-api.js";
import { calcularTotais, formatarCentavos } from "./pedidos.js";
import { listarProdutosAtivos } from "./produtos.js";
import { ErroValidacaoPedido, validarTotaisPedido } from "./validacao-pedido.js";

const errosDoPedido = new Map([
  ["Numero da mesa invalido", ["Informe um número de mesa válido.", "mesa"]],
  ["Ja existe um pedido em aberto com essa mesa", ["Já existe um pedido em aberto para esta mesa.", "mesa"]],
  ["Esta mesa já possui um pedido em aberto.", ["Esta mesa já possui um pedido em aberto.", "mesa"]],
  ["O pedido deve conter pelo menos um item", ["Adicione pelo menos um produto ao pedido.", "produtos"]],
  ["Quantidade inválida", ["Informe uma quantidade inteira maior que zero.", "produtos"]],
  ["Produto não encontrado", ["Um produto não foi encontrado. Confira o catálogo atualizado.", "catalogo"]],
  ["Produto indisponivel", ["Um produto ficou indisponível. Confira o catálogo atualizado.", "catalogo"]],
  ["Usuário autenticado não encontrado.", ["A conta da sessão não foi encontrada. Saia e entre novamente."]],
]);

function centavos(valor) {
  return Number(valor.toFixed(2).replace(".", ""));
}

async function consultarCatalogo() {
  const produtos = await listarProdutosAtivos();
  return produtos.map((produto) => {
    const precoUnitarioCentavos = centavos(produto.valorUnitario);
    if (!Number.isSafeInteger(precoUnitarioCentavos) || precoUnitarioCentavos <= 0) {
      throw new ApiError("O catálogo contém um preço que não pode ser exibido.");
    }
    return { ...produto, precoUnitarioCentavos };
  });
}

export function tratarFalha(falha, enviando) {
  if (falha instanceof ErroValidacaoPedido) return [falha.message, falha.campo];
  if (falha instanceof ApiError) {
    if (falha.status === 401) return [falha.message];
    if (falha.status === 403) return ["Acesso negado. Se necessário, saia e entre novamente."];
    if (enviando && [400, 404].includes(falha.status) && typeof falha.body === "string") {
      return errosDoPedido.get(falha.body.trim()) ?? ["O servidor rejeitou os dados do pedido."];
    }
    if (!enviando && falha.status === null) return [falha.message];
    if (enviando && (falha.status === null || falha.status >= 500
      || (falha.status >= 200 && falha.status < 300))) {
      return ["Não foi possível confirmar se o pedido foi criado. Verifique os pedidos em aberto antes de tentar novamente."];
    }
  }
  return [enviando ? "Não foi possível cadastrar o pedido." : "Não foi possível carregar os produtos."];
}

function iniciarFormulario() {
  const formulario = document.querySelector("#novo-pedido");
  const mesa = formulario.elements.mesa;
  const salvar = formulario.querySelector("button[type=submit]");
  const catalogo = document.querySelector("#catalogo-pedido");
  const estado = document.querySelector("#estado-catalogo");
  const tituloProdutos = document.querySelector("#titulo-produtos");
  const resumo = document.querySelector("#itens-pedido");
  const resumoVazio = document.querySelector("#resumo-vazio");
  const total = document.querySelector("#total-pedido");
  const erro = document.querySelector("#erro-pedido");
  const quantidades = new Map();
  let produtos = [];
  let salvando = false;
  let carregando = false;
  let catalogoDisponivel = false;
  let redirecionando = false;
  const seletor = criarSeletorProdutos((produto, quantidade) => {
    const novaQuantidade = (quantidades.get(produto.id) ?? 0) + quantidade;
    if (novaQuantidade > MAXIMO_INTEIRO_PEDIDO) {
      throw new ErroValidacaoPedido("A quantidade ultrapassa o limite aceito pelo servidor.");
    }
    quantidades.set(produto.id, novaQuantidade);
    atualizarResumo();
  });
  catalogo.append(seletor.elemento);

  function obterResumo() {
    const selecionados = produtos.filter(({ id }) => quantidades.has(id));
    return calcularTotais({
      itens: selecionados.map((produto) => ({ ...produto, quantidade: quantidades.get(produto.id) })),
    });
  }

  function atualizarResumo() {
    const pedido = obterResumo();
    resumoVazio.hidden = pedido.itens.length > 0;
    resumo.replaceChildren(...pedido.itens.map((item, indice) => {
      const linha = document.createElement("li");
      const nome = document.createElement("span");
      const subtotal = document.createElement("strong");
      nome.textContent = `${item.quantidade} × ${item.nome}`;
      subtotal.textContent = Number.isSafeInteger(item.subtotalCentavos)
        ? formatarCentavos(item.subtotalCentavos) : "Valor fora do limite";
      const controles = document.createElement("div");
      controles.className = "new-order__quantity";
      for (const [rotulo, valor] of [["Diminuir", item.quantidade - 1], ["Aumentar", item.quantidade + 1]]) {
        const botao = createButton(rotulo === "Diminuir" ? "−" : "+", {
          variant: "secondary",
          onClick() {
            if (salvando || carregando || valor < 1 || valor > MAXIMO_INTEIRO_PEDIDO) return;
            quantidades.set(item.id, valor);
            atualizarResumo();
            const linhaAtual = resumo.children[indice];
            (linhaAtual?.querySelector(`button[data-acao="${rotulo}"]:enabled`) ?? tituloProdutos).focus();
          },
        });
        botao.dataset.acao = rotulo;
        botao.dataset.limite = String(valor < 1 || valor > MAXIMO_INTEIRO_PEDIDO);
        botao.setAttribute("aria-label", `${rotulo} quantidade de ${item.nome}`);
        botao.disabled = salvando || carregando || botao.dataset.limite === "true";
        controles.append(botao);
      }
      const remover = createButton("Remover", {
        variant: "danger",
        onClick() {
          if (salvando || carregando) return;
          quantidades.delete(item.id);
          atualizarResumo();
          tituloProdutos.focus();
        },
      });
      remover.setAttribute("aria-label", `Remover ${item.nome}`);
      remover.disabled = salvando || carregando;
      controles.append(remover);
      linha.append(nome, subtotal, controles);
      return linha;
    }));
    total.textContent = Number.isSafeInteger(pedido.totalParcialCentavos)
      ? formatarCentavos(pedido.totalParcialCentavos) : "Valor fora do limite";
  }


  function atualizarCatalogo(atualizados) {
    const anteriores = new Map(produtos.map((produto) => [produto.id, produto]));
    const ativos = new Map(atualizados.map((produto) => [produto.id, produto]));
    let indisponivel = false;
    let precoMudou = false;
    for (const id of quantidades.keys()) {
      if (!ativos.has(id)) {
        quantidades.delete(id);
        indisponivel = true;
      } else if (ativos.get(id).valorUnitario !== anteriores.get(id)?.valorUnitario) {
        precoMudou = true;
      }
    }
    produtos = atualizados;
    catalogoDisponivel = true;
    seletor.definirProdutos(produtos);
    estado.textContent = produtos.length
      ? "" : "Nenhum produto disponível. Cadastre um produto antes de criar um pedido.";
    atualizarResumo();

    if (indisponivel) return "Um produto ficou indisponível e foi retirado. Confira o resumo antes de salvar.";
    if (precoMudou) return "O preço de um produto mudou. Confira o novo valor antes de salvar.";
    return "";
  }

  function atualizarControles() {
    salvar.disabled = salvando || carregando || !catalogoDisponivel || !produtos.length;
    seletor.definirBloqueado(salvando || carregando || !catalogoDisponivel);
    for (const botao of resumo.querySelectorAll("button")) {
      botao.disabled = salvando || carregando || botao.dataset.limite === "true";
    }
  }

  async function carregarCatalogo() {
    if (carregando || salvando) return;
    carregando = true;
    atualizarControles();
    estado.textContent = "Carregando produtos…";
    try {
      estado.classList.remove("message--error");
      const aviso = atualizarCatalogo(await consultarCatalogo());
      if (aviso) showMessage(erro, aviso, "error");
    } catch (falha) {
      catalogoDisponivel = false;
      seletor.definirProdutos([]);
      const [mensagem] = tratarFalha(falha, false);
      showMessage(estado, mensagem, "error");
      estado.append(createButton("Tentar novamente", { variant: "secondary", onClick: carregarCatalogo }));
    } finally {
      carregando = false;
      atualizarControles();
    }
  }

  mesa.addEventListener("input", () => mesa.removeAttribute("aria-invalid"));
  formulario.querySelector(".new-order__actions a").addEventListener("click", (event) => {
    if (salvando) event.preventDefault();
  });
  formulario.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (salvando || salvar.disabled) return;
    salvando = true;
    atualizarControles();
    mesa.readOnly = true;
    const rotuloSalvar = salvar.textContent;
    salvar.textContent = "Salvando…";
    erro.replaceChildren();
    mesa.removeAttribute("aria-invalid");

    let enviando = false;
    try {
      const dados = prepararCriacaoPedido(mesa.value, quantidades);
      const aviso = atualizarCatalogo(await consultarCatalogo());
      if (aviso) throw new ErroValidacaoPedido(aviso, "produtos");
      const resumoAtual = obterResumo();
      validarTotaisPedido(resumoAtual);

      enviando = true;
      const pedido = await criarPedido(dados);
      const parametros = new URLSearchParams({ pedidoCriado: "1" });
      const precosExibidos = new Map(resumoAtual.itens.map(({ id, valorUnitario }) => [id, valorUnitario]));
      if (centavos(pedido.valorTotal) !== resumoAtual.totalParcialCentavos
        || pedido.itens.some(({ produtoId, precoUnitario }) => precosExibidos.get(produtoId) !== precoUnitario)) {
        parametros.set("valoresAtualizados", "1");
      }
      window.location.replace(`./pedidos-em-aberto.html?${parametros}`);
      redirecionando = true;
    } catch (falha) {
      const [mensagem, campo] = tratarFalha(falha, enviando);
      showMessage(erro, mensagem, "error");
      if (campo === "mesa") {
        mesa.setAttribute("aria-invalid", "true");
        mesa.focus();
      } else if (campo === "produtos" || campo === "catalogo") {
        tituloProdutos.focus();
      }
      if (campo === "catalogo") {
        salvando = false;
        await carregarCatalogo();
      }
    } finally {
      if (!redirecionando) {
        salvando = false;
        mesa.readOnly = false;
        salvar.textContent = rotuloSalvar;
        atualizarControles();
      }
    }
  });

  window.addEventListener("pageshow", (evento) => {
    if (evento.persisted && !document.body.hidden) carregarCatalogo();
  });
  carregarCatalogo();
}

if (!document.body.hidden) iniciarFormulario();
