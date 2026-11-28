import { ApiError } from "./api.js";
import { mensagemSessaoInvalida, readSession, signIn } from "./auth.js";
import { showMessage } from "./components.js";

const ordersPage = "./pages/pedidos-em-aberto.html";
const form = document.querySelector(".login-form");
const email = form.elements.email;
const password = form.elements.senha;
const message = form.querySelector("#login-message");
const toggle = form.querySelector(".password-toggle");
const submit = form.querySelector('[type="submit"]');
const submitLabel = submit.textContent;
let submitting = false;

function restoreSession() {
  const { session, reason } = readSession();
  if (session) {
    window.location.replace(ordersPage);
    return;
  }

  const sessionReason = reason ?? new URLSearchParams(window.location.search).get("sessao");
  if (["expired", "invalid", "unauthorized"].includes(sessionReason)) {
    showError(mensagemSessaoInvalida);
  }
}

function clearError() {
  message.textContent = "";
  for (const input of [email, password]) {
    input.removeAttribute("aria-invalid");
    input.removeAttribute("aria-describedby");
  }
}

function showError(text, ...inputs) {
  for (const input of inputs) {
    input.setAttribute("aria-invalid", "true");
    input.setAttribute("aria-describedby", message.id);
  }
  showMessage(message, text, "error");
  inputs[0]?.focus();
}

function setPasswordVisible(visible) {
  password.type = visible ? "text" : "password";
  toggle.setAttribute("aria-label", visible ? "Ocultar senha" : "Mostrar senha");
}

function restoreLogin(event) {
  if (event.persisted) {
    password.value = "";
    setPasswordVisible(false);
    clearError();
  }
  restoreSession();
}

window.addEventListener("pageshow", restoreLogin);

toggle.addEventListener("click", () => setPasswordVisible(password.type === "password"));
form.addEventListener("input", clearError);
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (submitting) return;
  clearError();

  const emptyFields = [email, password].filter((input) => input.validity.valueMissing);
  if (emptyFields.length) {
    showError("Preencha os campos obrigatórios.", ...emptyFields);
    return;
  }

  if (email.validity.typeMismatch) {
    showError("Informe um e-mail válido.", email);
    return;
  }

  submitting = true;
  submit.disabled = true;
  submit.textContent = "Entrando…";
  form.setAttribute("aria-busy", "true");
  try {
    await signIn(email.value, password.value);
    password.value = "";
    window.location.replace(ordersPage);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      showError("E-mail ou senha inválidos.", email, password);
    } else {
      showError(error instanceof ApiError ? error.message : "Não foi possível iniciar a sessão.");
    }
  } finally {
    submitting = false;
    submit.disabled = false;
    submit.textContent = submitLabel;
    form.removeAttribute("aria-busy");
  }
});

toggle.disabled = false;
submit.disabled = false;
restoreSession();
