package com.comandadigital.comanda_digital_api.entity.requestdto;

import java.math.BigDecimal;

public record ProdutoRequestDTO(String nome, BigDecimal precoUnitario) {
}
