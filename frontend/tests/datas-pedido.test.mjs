import assert from "node:assert/strict";
import { formatarDataPedido } from "../js/datas-pedido.js";

assert.equal(formatarDataPedido("2026-11-28T15:18:00.123456"), "28/11/2026 às 15:18");
assert.equal(formatarDataPedido("2026-11-28T00:01"), "28/11/2026 às 00:01");
assert.equal(formatarDataPedido("2024-02-29T23:59:00"), "29/02/2024 às 23:59");
for (const invalida of [null, "", "2026-02-29T15:18", "2026-11-31T15:18", "2026-11-28T24:00", "2026-11-28T15:18Z"]) {
  assert.equal(formatarDataPedido(invalida), null);
}
