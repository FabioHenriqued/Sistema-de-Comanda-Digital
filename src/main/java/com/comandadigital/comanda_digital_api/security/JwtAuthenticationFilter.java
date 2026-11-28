package com.comandadigital.comanda_digital_api.security;

import com.comandadigital.comanda_digital_api.service.JwtService;
import com.comandadigital.comanda_digital_api.entity.TipoUsuario;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {
    private final JwtService jwtService;

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {

        String authHeader = request.getHeader("Authorization");

        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        String token = authHeader.substring(7);

        try {
            var claims = jwtService.validarToken(token);
            String email = claims.getSubject();
            Integer id = claims.get("id", Integer.class);
            String tipo = claims.get("tipo", String.class);
            if (id == null || id <= 0 || email == null || email.isBlank() || tipo == null) {
                throw new IllegalArgumentException("Identidade do token inválida.");
            }
            TipoUsuario papel = TipoUsuario.valueOf(tipo);

            var authentication = UsernamePasswordAuthenticationToken.authenticated(
                    new UsuarioAutenticado(id, email), null,
                    java.util.List.of(new SimpleGrantedAuthority("ROLE_" + papel.name())));

            authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
            SecurityContextHolder.getContext().setAuthentication(authentication);
        } catch (JwtException | IllegalArgumentException e) {
            SecurityContextHolder.clearContext();
        }

        filterChain.doFilter(request, response);
    }

}
