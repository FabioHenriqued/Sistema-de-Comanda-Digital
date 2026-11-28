import assert from "node:assert/strict";
import { ApiError } from "../js/api.js";

globalThis.document = { body: { dataset: {} } };
globalThis.sessionStorage = { getItem: () => null };
globalThis.window = { location: { replace() {} }, addEventListener() {} };

const { tratarFalha } = await import("../js/novo-pedido.js");
const mensagem = "Esta mesa já possui um pedido em aberto.";
const conflito = new ApiError(mensagem, { status: 400, body: mensagem });
assert.deepEqual(tratarFalha(conflito, true), [mensagem, "mesa"]);
