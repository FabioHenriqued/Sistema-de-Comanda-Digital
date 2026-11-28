export const API_ORIGIN = "http://localhost:8080";

export class ApiError extends Error {
  constructor(message, { status = null, body = null, cause } = {}) {
    super(message, { cause });
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

export async function request(path, { method = "GET", params, json, token, headers: requestHeaders } = {}) {
  const url = new URL(path, API_ORIGIN);
  if (url.origin !== API_ORIGIN) throw new TypeError("Origem da API inválida.");

  for (const [name, value] of Object.entries(params ?? {})) {
    for (const entry of [].concat(value)) {
      if (entry != null) url.searchParams.append(name, entry);
    }
  }

  const headers = new Headers(requestHeaders);
  if (json !== undefined) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const body = JSON.stringify(json);

  let response;
  let text;
  try {
    response = await fetch(url, { method, headers, body, credentials: "omit", redirect: "error" });
    text = await response.text();
  } catch (cause) {
    throw new ApiError("Não foi possível conectar ao servidor. Verifique se o backend está em execução.", { cause });
  }

  let data = text || null;
  if (text && /[/+]json\b/i.test(response.headers.get("Content-Type") ?? "")) {
    try {
      data = JSON.parse(text);
    } catch (cause) {
      if (response.ok) throw new ApiError("Resposta inesperada do servidor.", { status: response.status, cause });
    }
  }

  if (!response.ok) {
    throw new ApiError(`O servidor respondeu com HTTP ${response.status}.`, { status: response.status, body: data });
  }
  return data;
}
