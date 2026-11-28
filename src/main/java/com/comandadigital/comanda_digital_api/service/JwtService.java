package com.comandadigital.comanda_digital_api.service;

import com.comandadigital.comanda_digital_api.entity.Usuario;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtParser;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.util.Date;

@Service
public class JwtService {
    private final SecretKey secretKey;
    private final JwtParser parser;
    private final long expiracao = 86400000;

    public JwtService(@Value("${api.security.token.secret}")String secret){
        this.secretKey = Keys.hmacShaKeyFor(Decoders.BASE64.decode(secret));
        this.parser = Jwts.parser().verifyWith(secretKey).build();
    }

    public String gerarToken(Usuario usuario){
        Date agora = new Date();
        Date dataExpiracao = new Date(agora.getTime() + expiracao);

        return Jwts.builder()
                .subject(usuario.getEmail())
                .claim("id", usuario.getId())
                .claim("tipo", usuario.getTipo().name())
                .issuedAt(agora)
                .expiration(dataExpiracao)
                .signWith(secretKey)
                .compact();
    }

    public Claims validarToken(String token) {
        Claims claims = parser.parseSignedClaims(token).getPayload();
        if (claims.getExpiration() == null) {
            throw new IllegalArgumentException("Token sem expiração.");
        }
        return claims;
    }
}

