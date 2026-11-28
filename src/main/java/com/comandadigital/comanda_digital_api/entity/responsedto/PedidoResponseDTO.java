package com.comandadigital.comanda_digital_api.entity.responsedto;

import com.comandadigital.comanda_digital_api.entity.StatusPedido;
import com.fasterxml.jackson.annotation.JsonFormat;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record PedidoResponseDTO(Integer usuarioId, String nomeUsuario, Integer pedidoId, Integer numeroMesa,
        BigDecimal valorTotal, StatusPedido status, List<ItemPedidoResponseDTO> itens, Long versao,
        @JsonFormat(shape = JsonFormat.Shape.STRING) LocalDateTime horaAbertura,
        @JsonFormat(shape = JsonFormat.Shape.STRING) LocalDateTime horaFechamento) {
}
