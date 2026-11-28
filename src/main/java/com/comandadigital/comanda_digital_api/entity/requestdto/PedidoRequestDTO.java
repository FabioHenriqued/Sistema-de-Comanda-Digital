package com.comandadigital.comanda_digital_api.entity.requestdto;

import java.util.List;

// usuarioId permanece no DTO para clientes legados. A autoria vem do JWT.
public record PedidoRequestDTO(Integer usuarioId, Integer numeroMesa, List<ItemPedidoRequestDTO> itens) {
}
