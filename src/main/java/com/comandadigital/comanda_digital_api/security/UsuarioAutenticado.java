package com.comandadigital.comanda_digital_api.security;

import java.security.Principal;

public record UsuarioAutenticado(Integer id, String email) implements Principal {
    @Override
    public String getName() {
        return email;
    }
}
