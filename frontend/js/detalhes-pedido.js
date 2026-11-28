import "./layout.js";
import { ApiError } from "./api.js";
import { getAuthenticatedUser } from "./auth.js";
import { exibirDataPedido } from "./datas-pedido.js";
import { abrirDialogo, createButton, createModal, createStatus, showMessage } from "./components.js";
import { criarSeletorProdutos } from "./seletor-produtos.js";
import { criarSeletorQuantidade } from "./seletor-quantidade.js";
import { montarItemEdicao as montarItem, revisarPrecosDeNovosItens } from "./itens-edicao.js";
import { atualizarPedidoEmAberto, excluirPedido, finalizarPedido, MAXIMO_INTEIRO_PEDIDO, obterPedidoEmAberto } from "./pedidos-api.js";
import { calcularTotais, formatarCentavos, formatarMesa } from "./pedidos.js";
import { listarProdutosAtivos } from "./produtos.js";
import { ErroValidacaoPedido, validarQuantidade, validarQuantidadesPedido, validarTotaisPedido } from "./validacao-pedido.js";

const mensagensDeNegocio = new Map([
  ["Pedido não encontrado", "Pedido não encontrado. Ele pode ter sido excluído."],
  ["Pedido já finalizado", "O pedido já foi finalizado."],
  ["Somente pedidos em aberto podem ser excluídos.", "Somente pedidos em aberto podem ser excluídos."],
  ["Não é possivel editar pedido ja finalizado", "O pedido foi finalizado e não pode mais ser editado."],
  ["O pedido deve conter pelo menos um item", "Adicione pelo menos um produto ao pedido."],
  ["Quantidade de item deve ser maior que 0", "Informe uma quantidade inteira maior que zero."],
  ["Produto não encontrado", "Um produto do pedido não foi encontrado."],
  ["Produto indisponivel", "Um produto ficou inativo. Confira os itens antes de salvar."],
]);
const mensagemConflito = "Este pedido foi alterado por outra proprietária. Atualize os dados antes de continuar.";
const mensagemIndisponivel = "O pedido não está mais em aberto. Ele pode ter sido finalizado ou excluído.";

function mensagemDeFalha(erro, padrao) {
  if (erro instanceof ErroValidacaoPedido) return erro.message;
  if (erro instanceof ApiError) {
    if (erro.status === null || erro.status === 401) return erro.message;
    if (erro.status === 403) return "Acesso ao pedido negado. Se necessário, saia e entre novamente.";
    if ([400, 404].includes(erro.status) && typeof erro.body === "string") {
      return mensagensDeNegocio.get(erro.body.trim()) ?? padrao;
    }
  }
  return padrao;
}

function informarFalha(alvo, erro, padrao) {
  showMessage(alvo, mensagemDeFalha(erro, padrao), "error");
}

function itensDoPedido(pedido) {
  return pedido.itens.map(({ produtoId, nomeProduto, quantidade, precoUnitario, itemId }) =>
    montarItem(produtoId, nomeProduto, quantidade, precoUnitario, itemId));
}

function assinaturaItens(itens) {
  return itens.map(({ produtoId, quantidade, precoUnitario, itemId }) =>
    JSON.stringify([itemId, produtoId, quantidade, precoUnitario])).sort().join("|");
}

function assinaturaValores(itens) {
  return itens.map(({ produtoId, quantidade, precoUnitario }) =>
    JSON.stringify([produtoId, quantidade, precoUnitario])).sort().join("|");
}

function validarQuantidadeDoItem(quantidade) {
  validarQuantidade(quantidade);
  if (quantidade > MAXIMO_INTEIRO_PEDIDO) {
    throw new ErroValidacaoPedido("A quantidade ultrapassa o limite aceito pelo servidor.");
  }
}

async function abrirCatalogo(incluirItem, origem) {
  const painel = document.createElement("div");
  painel.className = "order-details__picker";
  const estado = document.createElement("div");
  estado.setAttribute("role", "status");
  estado.textContent = "Carregando produtos…";
  const modal = createModal("Adicionar Produto", painel);
  const seletor = criarSeletorProdutos((produto, quantidade) => {
    incluirItem(montarItem(produto.id, produto.nome, quantidade, produto.valorUnitario));
    modal.close();
  });
  painel.append(estado, seletor.elemento);
  modal.addEventListener("close", () => {
    seletor.destruir();
  }, { once: true });
  document.body.append(modal);
  abrirDialogo(modal, { origem, remover: true });
  try {
    const produtos = await listarProdutosAtivos();
    if (!modal.open) return;
    seletor.definirProdutos(produtos);
    estado.textContent = produtos.length ? "" : "Nenhum produto ativo disponível.";
  } catch (erro) {
    if (modal.open) informarFalha(estado, erro, "Não foi possível carregar os produtos.");
  }
}

function criarLinha(item, indice, alterarQuantidade, removerItem, salvando) {
  const linha = document.createElement("li");
  linha.className = "order-details__item";
  linha.innerHTML = `
    <h3></h3>
    <dl class="open-order__facts">
      <div><dt>Preço unitário</dt><dd data-preco></dd></div>
      <div><dt>Subtotal</dt><dd data-subtotal></dd></div>
    </dl>
  `;
  linha.querySelector("h3").textContent = item.nome;
  linha.querySelector("[data-preco]").textContent = formatarCentavos(item.precoUnitarioCentavos);
  const subtotal = linha.querySelector("[data-subtotal]");
  function exibirSubtotal(quantidade) {
    const valor = item.precoUnitarioCentavos * quantidade;
    subtotal.textContent = quantidade === null ? "—"
      : Number.isSafeInteger(valor) ? formatarCentavos(valor) : "Valor fora do limite";
  }
  exibirSubtotal(item.quantidade);

  const quantidade = criarSeletorQuantidade({
    inicial: item.quantidade, rotulo: `Quantidade de ${item.nome}`, bloqueado: salvando,
    aoAlterar(valor) {
      exibirSubtotal(valor);
      alterarQuantidade(indice, valor);
    },
  });
  const remover = createButton("Remover", { variant: "danger", onClick: () => removerItem(indice) });
  remover.setAttribute("aria-label", `Remover ${item.nome}`);
  remover.disabled = salvando;
  linha.append(quantidade.elemento, remover);
  return linha;
}

function iniciarEditor(id) {
  const estado = document.querySelector("#estado-detalhes");
  const painel = document.querySelector("#detalhes-pedido");
  const lista = document.querySelector("#detalhes-itens");
  const vazio = document.querySelector("#detalhes-itens-vazios");
  const total = document.querySelector("#detalhes-total");
  const erro = document.querySelector("#erro-edicao");
  const confirmacao = document.querySelector("#confirmacao-edicao");
  const adicionar = document.querySelector("#adicionar-produto");
  const salvar = document.querySelector("#salvar-alteracoes");
  const cancelar = document.querySelector("#cancelar-edicao");
  const excluir = document.querySelector("#excluir-pedido");
  const finalizar = document.querySelector("#finalizar-pedido");
  const avisoFinalizacao = document.querySelector("#aviso-finalizacao");
  let pedido;
  let originais = [];
  let rascunho = [];
  let salvando = false;

  function temAlteracoes() {
    return temQuantidadeInvalida() || assinaturaItens(rascunho) !== assinaturaItens(originais);
  }

  function temQuantidadeInvalida() {
    return Boolean(lista.querySelector('input[aria-invalid="true"]'));
  }

  function pedidoMudou(atual) {
    return atual.versao !== pedido.versao || atual.numeroMesa !== pedido.numeroMesa || atual.usuarioId !== pedido.usuarioId
      || atual.valorTotal !== pedido.valorTotal || assinaturaItens(itensDoPedido(atual)) !== assinaturaItens(originais);
  }

  function protegerSaida(evento) {
    if (!getAuthenticatedUser()) return;
    evento.preventDefault();
    evento.returnValue = "";
  }

  function renderizarItens() {
    const calculo = calcularTotais({ itens: rascunho });
    lista.replaceChildren(...calculo.itens.map((item, indice) => criarLinha(item, indice, alterarQuantidade, removerItem, salvando)));
    vazio.hidden = rascunho.length > 0;
    atualizarValoresEControles(calculo);
  }

  function atualizarValoresEControles(calculo = calcularTotais({ itens: rascunho })) {
    const alterado = temAlteracoes();
    const invalida = temQuantidadeInvalida();
    const valor = alterado ? calculo.totalParcialCentavos : Math.round(pedido.valorTotal * 100);
    total.textContent = invalida ? "Quantidade inválida"
      : Number.isSafeInteger(valor) ? formatarCentavos(valor) : "Valor fora do limite";
    salvar.disabled = salvando || !alterado || invalida;
    cancelar.disabled = salvando || !alterado;
    adicionar.disabled = salvando;
    excluir.disabled = salvando || pedido.status !== "EM_ABERTO";
    finalizar.disabled = excluir.disabled || alterado;
    avisoFinalizacao.hidden = !alterado;
    if (alterado) finalizar.setAttribute("aria-describedby", avisoFinalizacao.id);
    else finalizar.removeAttribute("aria-describedby");
    if (alterado) window.addEventListener("beforeunload", protegerSaida);
    else window.removeEventListener("beforeunload", protegerSaida);
  }

  function exibirPedido(atual) {
    pedido = atual;
    originais = itensDoPedido(atual);
    rascunho = [...originais];
    document.querySelector("#mesa-pedido").textContent = formatarMesa(atual.numeroMesa);
    document.querySelector("#id-pedido").textContent = atual.pedidoId;
    exibirDataPedido(document.querySelector("#hora-abertura"), atual.horaAbertura);
    document.querySelector("#linha-fechamento").hidden = atual.horaFechamento == null;
    exibirDataPedido(document.querySelector("#hora-fechamento"), atual.horaFechamento);
    document.querySelector("#status-pedido").replaceChildren(createStatus("Em aberto", "success"));
    document.querySelector("#proprietaria-pedido").textContent =
      atual.nomeUsuario || (atual.usuarioId ? `ID ${atual.usuarioId}` : "Não informada");
    adicionar.hidden = document.querySelector("#acoes-edicao").hidden = false;
    estado.textContent = "";
    painel.hidden = false;
    renderizarItens();
  }

  function rascunhoAlterado() {
    erro.textContent = "";
    confirmacao.textContent = "";
    renderizarItens();
  }

  function alterarQuantidade(indice, quantidade) {
    if (salvando) return;
    if (quantidade !== null) rascunho[indice] = { ...rascunho[indice], quantidade };
    erro.textContent = "";
    confirmacao.textContent = "";
    atualizarValoresEControles();
  }

  function removerItem(indice) {
    if (salvando) return;
    rascunho.splice(indice, 1);
    rascunhoAlterado();
    const linha = lista.children[Math.min(indice, lista.children.length - 1)];
    (linha?.querySelector("button:enabled") ?? adicionar).focus();
  }

  async function carregar({ preservarEmFalha = false } = {}) {
    if (!preservarEmFalha) painel.hidden = true;
    estado.classList.remove("message--error");
    estado.textContent = "Carregando pedido…";
    try {
      const atual = await obterPedidoEmAberto(id);
      if (!atual) {
        rascunho = [...originais];
        lista.replaceChildren();
        window.removeEventListener("beforeunload", protegerSaida);
        painel.hidden = true;
        showMessage(estado, "Pedido não encontrado entre os pedidos em aberto. Ele pode ter sido finalizado ou excluído.", "error");
        return;
      }
      exibirPedido(atual);
      erro.textContent = confirmacao.textContent = "";
    } catch (falha) {
      painel.hidden = !preservarEmFalha;
      informarFalha(estado, falha, "Não foi possível carregar os detalhes.");
      if (!(falha instanceof ErroValidacaoPedido)) {
        estado.append(createButton("Tentar novamente", {
          variant: "secondary", onClick: () => preservarEmFalha ? atualizarDados() : carregar(),
        }));
      }
    }
  }

  async function atualizarDados(aoConfirmar) {
    if (salvando || (temAlteracoes() && !window.confirm("Ao atualizar, as alterações locais não salvas serão descartadas. Deseja continuar?"))) return;
    aoConfirmar?.();
    salvando = true;
    atualizarValoresEControles();
    try {
      await carregar({ preservarEmFalha: true });
    } finally {
      salvando = false;
      if (!painel.hidden) atualizarValoresEControles();
    }
  }

  function apresentarConflito(alvo, falha, aoConfirmar) {
    if (!(falha instanceof ApiError) || ![409, 404].includes(falha.status)) return false;
    showMessage(alvo, falha.status === 409 ? mensagemConflito : mensagemIndisponivel, "error");
    alvo.append(createButton("Atualizar pedido", { variant: "secondary", onClick: () => atualizarDados(aoConfirmar) }));
    return true;
  }

  function conferirPedidoAtual(atual) {
    if (!atual) throw new ApiError(mensagemIndisponivel, { status: 404 });
    if (pedidoMudou(atual)) throw new ApiError(mensagemConflito, { status: 409 });
  }

  function conferirCatalogo(produtos) {
    const revisado = revisarPrecosDeNovosItens(rascunho, produtos);
    const mudou = revisado.some((item, indice) => item !== rascunho[indice]);
    rascunho = revisado;
    if (mudou) throw new ErroValidacaoPedido("O preço de um novo item mudou. Confira o resumo antes de salvar.");
  }

  adicionar.addEventListener("click", () => {
    if (salvando) return;
    abrirCatalogo((item) => {
      const indice = rascunho.findIndex(({ produtoId }) => produtoId === item.produtoId);
      if (indice < 0) {
        const original = originais.find(({ produtoId }) => produtoId === item.produtoId);
        rascunho.push(original ? { ...original, quantidade: item.quantidade } : item);
      }
      else {
        const quantidade = rascunho[indice].quantidade + item.quantidade;
        validarQuantidadeDoItem(quantidade);
        rascunho[indice] = { ...rascunho[indice], quantidade };
      }
      rascunhoAlterado();
    }, adicionar);
  });

  cancelar.addEventListener("click", () => {
    if (salvando || !temAlteracoes() || !window.confirm("Descartar as alterações não salvas?")) return;
    rascunho = [...originais];
    rascunhoAlterado();
  });

  async function verificarDepoisDaFalha(acao) {
    try {
      const atual = await obterPedidoEmAberto(id);
      if (!atual) return "O pedido não aparece mais entre os abertos. Ele pode ter sido excluído ou finalizado. Volte à listagem para conferir.";
      if (pedidoMudou(atual)) return `O pedido ainda está em aberto, mas mudou. Recarregue os detalhes antes de ${acao.verbo}.`;
      return `O pedido ainda está em aberto. Não foi possível confirmar a ${acao.nome}. Você pode tentar novamente.`;
    } catch {
      return `Não foi possível verificar se a ${acao.nome} foi concluída. Consulte os pedidos em aberto quando a conexão voltar.`;
    }
  }

  function abrirConfirmacao(acao) {
    if (salvando || pedido?.status !== "EM_ABERTO" || (acao.exigeRascunhoLimpo && temAlteracoes())) return;
    const retorno = document.createElement("div");
    retorno.setAttribute("role", "alert");
    const modal = createModal(acao.titulo, ...acao.conteudo, retorno);
    modal.classList.add(acao.classe);
    modal.setAttribute("aria-describedby", acao.conteudo.map(({ id }) => id).filter(Boolean).join(" "));

    const acoes = modal.querySelector(".modal__actions");
    const desistir = acoes.querySelector("button");
    desistir.textContent = "Cancelar";
    desistir.autofocus = true;
    const confirmar = createButton(acao.titulo, {
      variant: acao.variante,
      async onClick() {
        if (salvando || confirmar.disabled) return;
        if (acao.exigeRascunhoLimpo && temAlteracoes()) {
          showMessage(retorno, "Salve ou descarte as alterações antes de finalizar.", "error");
          return;
        }
        salvando = confirmar.disabled = desistir.disabled = true;
        confirmar.textContent = acao.carregando;
        retorno.textContent = "";
        renderizarItens();
        let enviando = false;
        let concluido = false;
        try {
          const atual = await obterPedidoEmAberto(id);
          conferirPedidoAtual(atual);

          enviando = true;
          await acao.executar(id, pedido.versao);
          concluido = true;
          window.removeEventListener("beforeunload", protegerSaida);
          window.location.replace(`./pedidos-em-aberto.html?${acao.confirmacao}=1`);
        } catch (falha) {
          if (apresentarConflito(retorno, falha, () => modal.close())) return;
          if (enviando && falha instanceof ApiError && (falha.status === null || falha.status >= 500
            || (falha.status >= 200 && falha.status < 300))) {
            showMessage(retorno, await verificarDepoisDaFalha(acao), "error");
          } else {
            informarFalha(retorno, falha, `Não foi possível ${acao.verbo} o pedido.`);
          }
        } finally {
          if (!concluido) {
            salvando = confirmar.disabled = desistir.disabled = false;
            confirmar.textContent = acao.titulo;
            renderizarItens();
            confirmar.focus();
          }
        }
      },
    });
    acoes.append(confirmar);
    modal.addEventListener("cancel", (evento) => {
      if (salvando) evento.preventDefault();
    });
    document.body.append(modal);
    abrirDialogo(modal, { foco: desistir, origem: acao.botao, remover: true });
  }

  excluir.addEventListener("click", () => {
    if (excluir.disabled || !pedido) return;
    const descricao = document.createElement("p");
    descricao.id = "pergunta-exclusao";
    descricao.textContent = `Tem certeza de que deseja excluir o pedido da mesa ${pedido.numeroMesa}? Esta ação não poderá ser desfeita pela interface.`;
    if (temAlteracoes()) descricao.append(" As alterações não salvas serão descartadas se você confirmar a exclusão.");
    abrirConfirmacao({
      titulo: "Excluir pedido", botao: excluir, variante: "danger", classe: "order-delete-modal",
      conteudo: [descricao], nome: "exclusão", verbo: "excluir", carregando: "Excluindo…",
      executar: excluirPedido, confirmacao: "pedidoExcluido",
    });
  });

  finalizar.addEventListener("click", () => {
    if (finalizar.disabled || !pedido || temAlteracoes()) return;
    const pergunta = document.createElement("p");
    pergunta.id = "pergunta-finalizacao";
    pergunta.textContent = `Tem certeza de que deseja finalizar o pedido da mesa ${pedido.numeroMesa}?`;
    const aviso = document.createElement("p");
    aviso.id = "consequencia-finalizacao";
    aviso.textContent = "Após a finalização, o pedido não poderá mais ser editado e deixará de aparecer na lista de pedidos em aberto.";

    const resumo = document.createElement("dl");
    resumo.className = "open-order__facts";
    resumo.innerHTML = `
      <div><dt>Mesa</dt><dd data-mesa></dd></div>
      <div><dt>Abertura</dt><dd data-abertura></dd></div>
      <div><dt>Quantidade total de itens</dt><dd data-itens></dd></div>
      <div><dt>Valor total</dt><dd data-total></dd></div>
    `;
    resumo.querySelector("[data-mesa]").textContent = pedido.numeroMesa;
    exibirDataPedido(resumo.querySelector("[data-abertura]"), pedido.horaAbertura);
    resumo.querySelector("[data-itens]").textContent = originais.reduce((total, item) => total + item.quantidade, 0);
    const totalOficial = Math.round(pedido.valorTotal * 100);
    resumo.querySelector("[data-total]").textContent = Number.isSafeInteger(totalOficial)
      ? formatarCentavos(totalOficial)
      : new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(pedido.valorTotal);

    abrirConfirmacao({
      titulo: "Finalizar pedido", botao: finalizar, variante: "primary", classe: "order-finish-modal",
      conteudo: [pergunta, resumo, aviso], nome: "finalização", verbo: "finalizar", carregando: "Finalizando…",
      executar: finalizarPedido, confirmacao: "pedidoFinalizado", exigeRascunhoLimpo: true,
    });
  });

  document.querySelector(".open-orders-back").addEventListener("click", (evento) => {
    if (salvando || (temAlteracoes() && !window.confirm("Voltar e descartar as alterações não salvas?"))) {
      evento.preventDefault();
    } else {
      window.removeEventListener("beforeunload", protegerSaida);
    }
  });

  salvar.addEventListener("click", async () => {
    if (salvar.disabled || salvando || !temAlteracoes()) return;
    salvando = true;
    salvar.textContent = "Salvando…";
    erro.textContent = confirmacao.textContent = "";
    renderizarItens();
    let enviando = false;
    try {
      validarQuantidadesPedido(rascunho.map(({ quantidade }) => quantidade));
      rascunho.forEach(({ quantidade }) => validarQuantidadeDoItem(quantidade));
      const previsao = calcularTotais({ itens: rascunho });
      validarTotaisPedido(previsao);
      const [atual, produtos] = await Promise.all([
        obterPedidoEmAberto(id),
        rascunho.some(({ itemId }) => itemId == null) ? listarProdutosAtivos() : [],
      ]);
      conferirPedidoAtual(atual);
      conferirCatalogo(produtos);
      const valoresPrevistos = assinaturaValores(rascunho);
      enviando = true;
      const salvo = await atualizarPedidoEmAberto(id, pedido.versao, rascunho);
      const precoMudou = assinaturaValores(itensDoPedido(salvo)) !== valoresPrevistos
        || Math.round(salvo.valorTotal * 100) !== previsao.totalParcialCentavos;
      exibirPedido(salvo);
      showMessage(confirmacao, precoMudou
        ? "Pedido atualizado. O servidor registrou valores diferentes da prévia. Confira os itens e o total."
        : "Pedido atualizado com sucesso.");
    } catch (falha) {
      if (apresentarConflito(erro, falha)) return;
      if (enviando && falha instanceof ApiError && (falha.status === null || falha.status >= 500
        || (falha.status >= 200 && falha.status < 300))) {
        showMessage(erro, "Não foi possível confirmar a atualização. Consulte o pedido antes de tentar novamente.", "error");
      } else {
        informarFalha(erro, falha, "Não foi possível salvar as alterações.");
      }
    } finally {
      salvando = false;
      salvar.textContent = "Salvar Alterações";
      renderizarItens();
    }
  });

  window.addEventListener("pageshow", (evento) => {
    if (evento.persisted && !document.body.hidden && !salvando && !temAlteracoes()) carregar();
  });
  carregar();
}

if (!document.body.hidden) {
  const texto = new URLSearchParams(window.location.search).get("pedidoApi") ?? "";
  iniciarEditor(/^\d+$/.test(texto) ? Number(texto) : NaN);
}
