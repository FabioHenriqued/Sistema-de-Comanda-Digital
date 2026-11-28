import { createButton, createField, showMessage } from "./components.js";
import { formatarCentavos } from "./pedidos.js";
import { criarSeletorQuantidade } from "./seletor-quantidade.js";

const alfabetica = new Intl.Collator("pt-BR", { sensitivity: "base" });
const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
let sequencia = 0;

function normalizar(texto) {
  return texto.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR");
}

export function criarSeletorProdutos(adicionarAoPedido) {
  const elemento = document.createElement("div");
  elemento.className = "product-picker";
  const { field, input } = createField("Produto", { placeholder: "Pesquisar ou selecionar produto" });
  const controle = document.createElement("div");
  controle.className = "product-picker__control";
  const seta = createButton("", { variant: "secondary" });
  seta.classList.add("product-picker__toggle");
  seta.setAttribute("aria-label", "Abrir lista de produtos");
  controle.append(field, seta);

  const lista = document.createElement("ul");
  lista.className = "product-picker__list";
  lista.id = `produtos-disponiveis-${++sequencia}`;
  lista.setAttribute("role", "listbox");
  lista.setAttribute("aria-label", "Produtos disponíveis");
  lista.hidden = true;

  const estado = document.createElement("div");
  estado.className = "product-picker__status";
  estado.setAttribute("role", "status");

  input.autocomplete = "off";
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-haspopup", "listbox");
  for (const controle of [input, seta]) {
    controle.setAttribute("aria-controls", lista.id);
    controle.setAttribute("aria-expanded", "false");
  }

  const quantidade = criarSeletorQuantidade({ aoAlterar: atualizarAcao });
  const subtotal = document.createElement("p");
  subtotal.className = "product-picker__status";
  subtotal.setAttribute("role", "status");
  subtotal.hidden = true;
  const erro = document.createElement("div");
  erro.id = `${lista.id}-erro`;
  erro.className = "product-picker__status";
  erro.setAttribute("role", "alert");
  function adicionar() {
    if (botao.disabled) return;
    try {
      adicionarAoPedido(selecionado, quantidade.lerValor());
      selecionado = null;
      input.value = "";
      quantidade.definirValor(1);
      alternarVisibilidade(false);
      atualizarAcao();
    } catch (falha) {
      showMessage(erro, falha.message, "error");
    }
  }

  const botao = createButton("Adicionar ao pedido", { onClick: adicionar });
  elemento.append(controle, lista, estado, quantidade.elemento, subtotal, erro, botao);

  let produtos = [];
  let selecionado = null;
  let resultados = [];
  let ativo = -1;
  let aberto = false;
  let bloqueado = false;

  function atualizarAcao() {
    const valor = quantidade.lerValor();
    erro.textContent = "";
    botao.disabled = bloqueado || !selecionado || valor === null;
    subtotal.hidden = !selecionado || valor === null;
    if (!subtotal.hidden) {
      const preco = Math.round(selecionado.valorUnitario * 100);
      const total = preco * valor;
      subtotal.textContent = Number.isSafeInteger(total)
        ? `Preço unitário: ${formatarCentavos(preco)} · Subtotal: ${formatarCentavos(total)}`
        : "Subtotal fora do limite.";
    }
  }

  function alternarVisibilidade(exibir) {
    aberto = exibir;
    for (const controle of [input, seta]) controle.setAttribute("aria-expanded", String(exibir));
    seta.setAttribute("aria-label", exibir ? "Fechar lista de produtos" : "Abrir lista de produtos");
    lista.hidden = !exibir;
    if (!exibir) {
      ativo = -1;
      input.removeAttribute("aria-activedescendant");
      estado.textContent = "";
    }
  }

  function atualizarDestaque(indice) {
    const anterior = lista.children[ativo];
    anterior?.classList.remove("is-active");
    ativo = indice;
    const atual = lista.children[ativo];
    if (atual) {
      atual.classList.add("is-active");
      input.setAttribute("aria-activedescendant", atual.id);
      atual.scrollIntoView({ block: "nearest" });
    } else {
      input.removeAttribute("aria-activedescendant");
    }
  }

  function selecionar(produto) {
    if (selecionado?.id !== produto.id) quantidade.definirValor(1);
    selecionado = produto;
    input.value = produto.nome;
    alternarVisibilidade(false);
    atualizarAcao();
    quantidade.focarAjuste();
  }

  function abrir(todos = false) {
    if (input.disabled) return;
    const termo = todos || selecionado ? "" : normalizar(input.value.trim());
    const prefixos = [];
    const restantes = [];
    for (const produto of produtos) {
      const nome = normalizar(produto.nome);
      if (nome.startsWith(termo)) prefixos.push(produto);
      else if (nome.includes(termo)) restantes.push(produto);
    }
    resultados = [...prefixos, ...restantes];

    lista.replaceChildren(...resultados.map((produto, indice) => {
      const opcao = document.createElement("li");
      opcao.id = `${lista.id}-${indice}`;
      opcao.setAttribute("role", "option");
      opcao.setAttribute("aria-selected", String(produto.id === selecionado?.id));
      const nome = document.createElement("span");
      nome.textContent = produto.nome;
      const preco = document.createElement("strong");
      preco.textContent = moeda.format(produto.valorUnitario);
      opcao.append(nome, preco);
      // Mantém o foco no combobox até a opção ser escolhida.
      opcao.addEventListener("mousedown", (evento) => evento.preventDefault());
      opcao.addEventListener("click", () => selecionar(produto));
      return opcao;
    }));

    alternarVisibilidade(true);
    atualizarDestaque(-1);
    lista.scrollTop = 0;
    if (!resultados.length) estado.textContent = "Nenhum produto encontrado.";
    else estado.textContent = resultados.length === 1 ? "1 produto encontrado." : `${resultados.length} produtos encontrados.`;
  }

  input.addEventListener("click", () => {
    if (!aberto) abrir();
  });
  seta.addEventListener("click", (evento) => {
    if (aberto) alternarVisibilidade(false);
    else {
      if (evento.detail === 0) input.focus();
      abrir(true);
    }
  });
  seta.addEventListener("keydown", (evento) => {
    if (evento.key !== "ArrowDown" && evento.key !== "ArrowUp") return;
    evento.preventDefault();
    input.focus();
    abrir(true);
    atualizarDestaque(evento.key === "ArrowDown" ? 0 : resultados.length - 1);
  });
  input.addEventListener("input", () => {
    selecionado = null;
    atualizarAcao();
    abrir();
  });
  input.addEventListener("keydown", (evento) => {
    if (evento.isComposing) return;
    if (evento.key === "ArrowDown" || evento.key === "ArrowUp") {
      evento.preventDefault();
      if (!aberto) abrir();
      if (!resultados.length) return;
      const avancar = evento.key === "ArrowDown";
      const indice = ativo < 0 ? (avancar ? 0 : resultados.length - 1)
        : Math.min(resultados.length - 1, Math.max(0, ativo + (avancar ? 1 : -1)));
      atualizarDestaque(indice);
    } else if (evento.key === "Enter") {
      evento.preventDefault();
      if (aberto && ativo >= 0) selecionar(resultados[ativo]);
      else if (!aberto) abrir();
    }
  });
  elemento.addEventListener("keydown", (evento) => {
    if (evento.key !== "Escape" || !aberto) return;
    evento.preventDefault();
    evento.stopPropagation();
    alternarVisibilidade(false);
    input.focus();
  });
  elemento.addEventListener("focusout", (evento) => {
    if (evento.relatedTarget && !controle.contains(evento.relatedTarget)) alternarVisibilidade(false);
  });
  const eventos = new AbortController();
  document.addEventListener("pointerdown", (evento) => {
    if (aberto && !elemento.contains(evento.target)) alternarVisibilidade(false);
  }, { signal: eventos.signal });
  quantidade.campo.addEventListener("keydown", (evento) => {
    if (evento.key !== "Enter" || evento.isComposing) return;
    evento.preventDefault();
    adicionar();
  });

  function atualizarControles() {
    input.disabled = seta.disabled = bloqueado || produtos.length === 0;
    quantidade.definirBloqueado(input.disabled);
    if (input.disabled) alternarVisibilidade(false);
    atualizarAcao();
  }

  atualizarControles();
  return {
    elemento,
    definirProdutos(disponiveis) {
      produtos = [...disponiveis].sort((a, b) => alfabetica.compare(a.nome, b.nome));
      if (selecionado) {
        selecionado = produtos.find(({ id }) => id === selecionado.id) ?? null;
        input.value = selecionado?.nome ?? "";
      }
      atualizarControles();
      if (aberto) abrir();
    },
    definirBloqueado(valor) {
      bloqueado = valor;
      atualizarControles();
    },
    destruir() {
      eventos.abort();
    },
  };
}
