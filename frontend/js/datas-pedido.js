export function formatarDataPedido(valor) {
  const partes = typeof valor === "string"
    ? /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d(?:\.\d{1,9})?)?$/.exec(valor)
    : null;
  if (!partes) return null;
  const [, ano, mes, dia, hora, minuto] = partes;
  const bissexto = Number(ano) % 4 === 0 && (Number(ano) % 100 !== 0 || Number(ano) % 400 === 0);
  const dias = [31, bissexto ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][Number(mes) - 1];
  if (!dias || Number(dia) < 1 || Number(dia) > dias) return null;
  // A API entrega a hora local gravada, sem offset. Não a interprete como um instante UTC.
  return `${dia}/${mes}/${ano} às ${hora}:${minuto}`;
}

export function exibirDataPedido(alvo, valor) {
  const texto = formatarDataPedido(valor);
  if (texto === null) {
    alvo.textContent = "Data e horário indisponíveis";
    return;
  }
  const horario = document.createElement("time");
  horario.dateTime = valor;
  horario.textContent = texto;
  alvo.replaceChildren(horario);
}
