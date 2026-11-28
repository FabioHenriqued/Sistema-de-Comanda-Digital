import { ApiError, request } from "./api.js";

const sessionKey = "comanda-digital:sessao";
const legacySessionKey = "comanda-digital:proprietaria";
export const mensagemSessaoInvalida = "Sua sessão expirou ou não é mais válida. Entre novamente para continuar.";

function tokenExpiration(token) {
  if (typeof token !== "string" || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) return null;

  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { exp } = JSON.parse(atob(payload));
    return Number.isSafeInteger(exp) && exp > 0 ? exp : null;
  } catch {
    return null;
  }
}

function hasSessionData(session) {
  return Number.isSafeInteger(session?.usuarioId) && session.usuarioId > 0
    && typeof session.nome === "string" && session.nome.trim().length > 0
    && ["ADMIN", "FUNCIONARIO"].includes(session.tipo);
}

export function readSession() {
  const stored = sessionStorage.getItem(sessionKey);
  if (stored === null) return { session: null };

  let session;
  try {
    session = JSON.parse(stored);
  } catch {
    signOut();
    return { session: null, reason: "invalid" };
  }

  // A assinatura e a autorização são verificadas pelo backend.
  const expiresAt = tokenExpiration(session?.token);
  if (!hasSessionData(session) || expiresAt === null) {
    signOut();
    return { session: null, reason: "invalid" };
  }
  if (expiresAt <= Date.now() / 1000) {
    signOut();
    return { session: null, reason: "expired" };
  }
  return { session, expiresAt };
}

export async function signIn(email, password) {
  const result = await request("/auth/login", {
    method: "POST",
    json: { email: email.trim(), senha: password },
  });
  const expiresAt = tokenExpiration(result?.token);
  if (!hasSessionData(result) || expiresAt === null || expiresAt <= Date.now() / 1000) {
    throw new ApiError("Resposta inesperada do servidor.");
  }

  const { token, usuarioId, nome, tipo } = result;
  sessionStorage.setItem(sessionKey, JSON.stringify({ token, usuarioId, nome, tipo }));
  sessionStorage.removeItem(legacySessionKey);
}

export function getAuthenticatedUser() {
  const { session } = readSession();
  return session && { id: String(session.usuarioId), name: session.nome, tipo: session.tipo };
}

export async function requestAuthenticated(path, options) {
  const { session, reason } = readSession();
  if (!session) {
    if (reason) window.dispatchEvent(new Event("session-unauthorized"));
    throw new ApiError(reason ? mensagemSessaoInvalida : "Entre novamente para acessar o sistema.", { status: 401 });
  }

  try {
    return await request(path, { ...options, token: session.token });
  } catch (error) {
    if (error.status === 401) {
      const atual = readSession();
      if (atual.session?.token === session.token || atual.reason) {
        signOut();
        window.dispatchEvent(new Event("session-unauthorized"));
      }
      throw new ApiError(mensagemSessaoInvalida, { status: 401 });
    }
    throw error;
  }
}

export function signOut() {
  sessionStorage.removeItem(sessionKey);
  sessionStorage.removeItem(legacySessionKey);
}
