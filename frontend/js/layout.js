import { readSession, signOut } from "./auth.js";
import { abrirDialogo, createEmptyState } from "./components.js";

const pages = [
  ["pedidos-em-aberto", "Pedidos em Aberto"],
  ["novo-pedido", "Novo Pedido"],
  ["produtos", "Produtos"],
];

const currentPage = document.body.dataset.page;
const loginPage = "../index.html";

let expirationTimer;
let redirecionando = false;

function checkSession(fallbackReason) {
  clearTimeout(expirationTimer);
  const { session, expiresAt, reason } = readSession();
  document.body.hidden = !session;
  if (!session) {
    if (redirecionando) return null;
    redirecionando = true;
    const sessionReason = reason ?? fallbackReason;
    window.location.replace(sessionReason ? `${loginPage}?sessao=${sessionReason}` : loginPage);
  } else {
    const remaining = expiresAt * 1000 - Date.now();
    expirationTimer = setTimeout(checkSession, Math.min(remaining, 2_147_483_647));
  }
  return session;
}

const session = checkSession();
if (session) initializeLayout(session.nome);

window.addEventListener("pageshow", () => checkSession());
window.addEventListener("session-unauthorized", () => checkSession("unauthorized"));
window.addEventListener("pagehide", () => {
  clearTimeout(expirationTimer);
  document.body.hidden = true;
});

function initializeLayout(userName) {
  const shell = document.querySelector("#app-shell");
  const conteudo = document.querySelector("#conteudo");
  if (conteudo) conteudo.tabIndex = -1;

  shell.innerHTML = `
    <a class="skip-link" href="#conteudo">Ir para o conteúdo</a>
    <header class="app-header">
      <div class="app-header__inner">
        <button class="menu-toggle" type="button" aria-label="Abrir menu"
          aria-haspopup="dialog" aria-controls="menu-lateral" aria-expanded="false">
          <span class="menu-icon" aria-hidden="true"></span>
        </button>
        <a class="brand" href="./pedidos-em-aberto.html">
          <span class="brand__icon" aria-hidden="true"><span class="receipt-icon"></span></span>
          <span><strong>Comanda Digital</strong><small>Lanchonete</small></span>
        </a>
      </div>
    </header>
    <div class="app-sidebar"></div>
    <dialog id="menu-lateral" class="menu-drawer" aria-labelledby="menu-title">
      <div class="menu-drawer__header">
        <strong id="menu-title">Menu</strong>
        <button class="button button--secondary menu-close" type="button" aria-label="Fechar menu" autofocus>×</button>
      </div>
    </dialog>
  `;

  const navigation = document.createElement("nav");
  navigation.className = "navigation";
  navigation.setAttribute("aria-label", "Navegação principal");
  navigation.innerHTML = `
    <ul>
      ${pages.map(([id, label]) => `
        <li><a href="./${id}.html"${id === currentPage ? ' aria-current="page"' : ""}>${label}</a></li>
      `).join("")}
      <li class="navigation__exit"><button type="button">Sair</button></li>
    </ul>
  `;
  const account = document.createElement("small");
  account.textContent = userName;
  navigation.prepend(account);

  navigation.querySelector(".navigation__exit button").addEventListener("click", () => {
    signOut();
    checkSession();
  });

  const drawer = shell.querySelector(".menu-drawer");
  const sidebar = shell.querySelector(".app-sidebar");
  const toggle = shell.querySelector(".menu-toggle");
  const fecharMenu = shell.querySelector(".menu-close");
  const wideScreen = matchMedia("(min-width: 56rem)");

  function placeNavigation() {
    if (wideScreen.matches && drawer.open) {
      drawer.close();
    }
    (wideScreen.matches ? sidebar : drawer).append(navigation);
  }

  toggle.addEventListener("click", () => {
    abrirDialogo(drawer, { foco: fecharMenu, origem: toggle, alternativa: navigation.querySelector("a") });
    toggle.setAttribute("aria-expanded", "true");
  });

  fecharMenu.addEventListener("click", () => drawer.close());
  drawer.addEventListener("close", () => toggle.setAttribute("aria-expanded", "false"));
  drawer.addEventListener("click", (event) => {
    if (event.target !== drawer) return;
    const { left, right, top, bottom } = drawer.getBoundingClientRect();
    if (event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom) {
      drawer.close();
    }
  });

  wideScreen.addEventListener("change", placeNavigation);
  placeNavigation();

  document.querySelector("[data-placeholder]")?.append(
    createEmptyState("Em desenvolvimento"),
  );
}
