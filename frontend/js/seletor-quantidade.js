import { createButton } from "./components.js";
import { MAXIMO_INTEIRO_PEDIDO } from "./pedidos-api.js";

let sequencia = 0;

export function criarSeletorQuantidade({ inicial = 1, rotulo = "Quantidade", bloqueado = false, aoAlterar } = {}) {
  const elemento = document.createElement("div");
  elemento.className = "quantity-stepper";
  const controle = document.createElement("div");
  controle.className = "quantity-stepper__controls";
  const campo = document.createElement("input");
  campo.id = `quantidade-${++sequencia}`;
  campo.type = "text";
  campo.inputMode = "numeric";
  campo.className = "field__input";
  campo.value = String(inicial);
  const label = document.createElement("label");
  label.className = "field__label";
  label.htmlFor = campo.id;
  label.textContent = "Quantidade";
  campo.setAttribute("aria-label", rotulo);
  const erro = document.createElement("span");
  erro.className = "quantity-stepper__error";
  erro.id = `${campo.id}-erro`;
  erro.setAttribute("role", "status");
  campo.setAttribute("aria-describedby", erro.id);

  function lerValor() {
    const texto = campo.value.trim();
    const valor = /^\d+$/.test(texto) ? Number(texto) : NaN;
    return Number.isInteger(valor) && valor >= 1 && valor <= MAXIMO_INTEIRO_PEDIDO ? valor : null;
  }

  function atualizar() {
    const valor = lerValor();
    campo.disabled = bloqueado;
    campo.setAttribute("aria-invalid", String(valor === null));
    erro.textContent = valor === null ? "Informe uma quantidade inteira positiva dentro do limite aceito." : "";
    menos.disabled = bloqueado || valor === null || valor === 1;
    mais.disabled = bloqueado || valor === null || valor === MAXIMO_INTEIRO_PEDIDO;
    return valor;
  }

  function ajustar(variacao, botao) {
    if (botao.disabled) return;
    campo.value = String(lerValor() + variacao);
    const valor = atualizar();
    // Ao chegar ao limite, mantém o foco num botão sem abrir o teclado virtual.
    if (botao.disabled && document.activeElement === botao) {
      (variacao < 0 ? mais : menos).focus();
    }
    aoAlterar?.(valor);
  }

  const menos = createButton("−", { variant: "secondary", onClick: () => ajustar(-1, menos) });
  const mais = createButton("+", { variant: "secondary", onClick: () => ajustar(1, mais) });
  menos.setAttribute("aria-label", `Diminuir ${rotulo.toLocaleLowerCase("pt-BR")}`);
  mais.setAttribute("aria-label", `Aumentar ${rotulo.toLocaleLowerCase("pt-BR")}`);
  campo.addEventListener("input", () => aoAlterar?.(atualizar()));
  controle.append(menos, campo, mais);
  elemento.append(label, controle, erro);
  atualizar();

  return {
    elemento, campo, lerValor,
    definirValor(valor) {
      campo.value = String(valor);
      atualizar();
    },
    definirBloqueado(valor) {
      bloqueado = valor;
      atualizar();
    },
    focarAjuste() {
      mais.focus();
    },
  };
}
