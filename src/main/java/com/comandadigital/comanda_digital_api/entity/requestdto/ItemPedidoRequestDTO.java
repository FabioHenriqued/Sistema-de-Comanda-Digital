package com.comandadigital.comanda_digital_api.entity.requestdto;

public record ItemPedidoRequestDTO(Integer produtoId, Integer quantidade, Integer itemId) {
    public ItemPedidoRequestDTO(Integer produtoId, Integer quantidade) {
        this(produtoId, quantidade, null);
    }
}
