import "./layout.js";
import { ApiError } from "./api.js";
import { abrirDialogo, createButton, createCard, createEmptyState, createField, createModal, showMessage } from "./components.js";
import { excluirProduto, listarProdutosAtivos, salvarProduto } from "./produtos.js";
import { validarProduto } from "./validacao-produto.js";

const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

function mensagemDeErro(erro, padrao) {
  if (!(erro instanceof ApiError)) return padrao;
  if (erro.status === null || erro.status === 401) return erro.message;
  if (erro.status === 403) return "Acesso aos produtos negado. Se necessário, saia e entre novamente.";
  if (erro.status === 404) return "Produto não encontrado.";
  if (erro.status === 400 && typeof erro.body === "string") {
    const mensagem = erro.body.trim();
    if (["O nome é obrigatório", "O preço tem que ser maior que 0", "Informe um preço com até duas casas decimais",
      "O preço ultrapassa o limite permitido"].includes(mensagem)) return mensagem;
  }
  return padrao;
}

function criarCampo(rotulo, nome) {
  const { field, input } = createField(rotulo, { name: nome, required: true });
  const erro = document.createElement("span");
  erro.id = `erro-produto-${nome}`;
  erro.className = "product-field-error";
  erro.setAttribute("aria-live", "polite");
  input.setAttribute("aria-describedby", erro.id);
  field.append(erro);
  return {
    field,
    input,
    mostrarErro(mensagem) {
      erro.textContent = mensagem;
      input.setAttribute("aria-invalid", String(Boolean(mensagem)));
    },
  };
}

function iniciarProdutos() {
  const novo = document.querySelector("#novo-produto");
  const lista = document.querySelector("#lista-produtos");
  const estado = document.querySelector("#estado-produtos");
  const mensagem = document.querySelector("#mensagem-produtos");

  function criarCartao(produto) {
    const item = document.createElement("li");
    const nome = document.createElement("h2");
    nome.textContent = produto.nome;
    const preco = document.createElement("p");
    preco.textContent = moeda.format(produto.valorUnitario);

    const editar = createButton("Editar", {
      variant: "secondary", onClick: (evento) => abrirEditor(produto, evento.currentTarget),
    });
    const excluir = createButton("Excluir", {
      variant: "danger", onClick: (evento) => abrirConfirmacao(produto, evento.currentTarget),
    });
    editar.setAttribute("aria-label", `Editar ${produto.nome}`);
    excluir.setAttribute("aria-label", `Excluir ${produto.nome}`);
    const acoes = document.createElement("div");
    acoes.className = "product-actions";
    acoes.append(editar, excluir);

    item.append(createCard(nome, preco, acoes));
    return item;
  }

  async function atualizarLista({ aposAlteracao = false } = {}) {
    lista.setAttribute("aria-busy", "true");
    estado.classList.remove("message--error");
    estado.textContent = "Carregando produtos…";
    try {
      const produtos = await listarProdutosAtivos();
      lista.replaceChildren(...produtos.map(criarCartao));
      estado.replaceChildren();
      if (!produtos.length) {
        estado.append(createCard(createEmptyState("Nenhum produto cadastrado")));
      }
    } catch (erro) {
      if (aposAlteracao) lista.replaceChildren();
      showMessage(estado, mensagemDeErro(erro, "Não foi possível carregar os produtos."), "error");
      estado.append(createButton("Tentar novamente", { variant: "secondary", onClick: () => atualizarLista() }));
    } finally {
      lista.removeAttribute("aria-busy");
    }
  }

  function abrirModal({ titulo, conteudo, foco, origem, descricao, acao, variante, executar, sucesso, falha }) {
    const form = document.createElement("form");
    form.noValidate = true;
    form.append(...conteudo);
    const dialog = createModal(titulo, form);
    dialog.classList.add("product-modal");
    if (descricao) {
      descricao.id = `${dialog.getAttribute("aria-labelledby")}-descricao`;
      dialog.setAttribute("aria-describedby", descricao.id);
    }
    const campos = Array.from(form.querySelectorAll("input"));
    const valoresOriginais = campos.map(({ value }) => value);

    const erro = document.createElement("div");
    erro.setAttribute("role", "alert");
    const acoes = dialog.querySelector(".modal__actions");
    const cancelar = acoes.querySelector("button");
    cancelar.textContent = "Cancelar";
    const confirmar = createButton(acao, { variant: variante, type: "submit" });
    acoes.append(confirmar);
    form.append(erro, acoes);

    dialog.addEventListener("cancel", (evento) => {
      if (confirmar.disabled || (campos.some(({ value }, indice) => value !== valoresOriginais[indice])
        && !window.confirm("Descartar as alterações não salvas neste produto?"))) evento.preventDefault();
    });
    form.addEventListener("submit", async (evento) => {
      evento.preventDefault();
      if (confirmar.disabled) return;
      confirmar.disabled = cancelar.disabled = true;
      erro.textContent = "";

      try {
        confirmar.textContent = "Aguarde…";
        if (!await executar()) return;
        await atualizarLista({ aposAlteracao: true });
        dialog.close();
        showMessage(mensagem, sucesso);
      } catch (causa) {
        showMessage(erro, mensagemDeErro(causa, falha), "error");
      } finally {
        confirmar.disabled = cancelar.disabled = false;
        confirmar.textContent = acao;
      }
    });

    document.body.append(dialog);
    abrirDialogo(dialog, { foco: foco ?? cancelar, origem, alternativa: novo, remover: true });
  }

  function abrirEditor(produto, origem) {
    const nome = criarCampo("Nome do Produto", "nome");
    const preco = criarCampo("Preço Unitário", "preco");
    preco.input.inputMode = "decimal";
    preco.input.placeholder = "Ex.: 15,00";
    if (produto) {
      nome.input.value = produto.nome;
      preco.input.value = produto.valorUnitario.toFixed(2).replace(".", ",");
    }

    abrirModal({
      titulo: produto ? "Editar Produto" : "Novo Produto",
      conteudo: [nome.field, preco.field],
      foco: nome.input,
      origem,
      acao: "Salvar Produto",
      sucesso: produto ? "Produto atualizado com sucesso" : "Produto cadastrado com sucesso",
      falha: produto ? "Não foi possível atualizar o produto." : "Não foi possível cadastrar o produto.",
      async executar() {
        const valores = { nome: nome.input.value, preco: preco.input.value };
        const { erros } = validarProduto(valores.nome, valores.preco);
        nome.mostrarErro(erros.nome);
        preco.mostrarErro(erros.preco);
        if (erros.nome || erros.preco) {
          (erros.nome ? nome.input : preco.input).focus();
          return false;
        }
        await salvarProduto(valores, produto?.id);
        return true;
      },
    });
  }

  function abrirConfirmacao(produto, origem) {
    const pergunta = document.createElement("p");
    pergunta.textContent = "Deseja realmente excluir este produto?";
    const nome = document.createElement("strong");
    nome.textContent = produto.nome;
    abrirModal({
      titulo: "Excluir Produto",
      conteudo: [pergunta, nome],
      origem,
      descricao: pergunta,
      acao: "Excluir Produto",
      variante: "danger",
      sucesso: "Produto excluído com sucesso",
      falha: "Não foi possível excluir o produto.",
      async executar() {
        await excluirProduto(produto.id);
        return true;
      },
    });
  }

  novo.addEventListener("click", () => abrirEditor(undefined, novo));
  atualizarLista();
}

if (!document.body.hidden) iniciarProdutos();
