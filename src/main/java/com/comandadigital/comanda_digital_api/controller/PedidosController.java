package com.comandadigital.comanda_digital_api.controller;

import com.comandadigital.comanda_digital_api.entity.requestdto.EditarPedidoRequestDTO;
import com.comandadigital.comanda_digital_api.entity.requestdto.PedidoRequestDTO;
import com.comandadigital.comanda_digital_api.entity.responsedto.PedidoResponseDTO;
import com.comandadigital.comanda_digital_api.service.PedidoService;
import com.comandadigital.comanda_digital_api.exception.RegraNegocioException;
import com.comandadigital.comanda_digital_api.security.UsuarioAutenticado;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/pedido")
@RequiredArgsConstructor
public class PedidosController {
    private static final String CABECALHO_VERSAO = "X-Pedido-Versao";
    private final PedidoService pedidoService;

    @PostMapping
    public PedidoResponseDTO cadastrarPedido(@RequestBody PedidoRequestDTO pedidoRequestDTO,
            @AuthenticationPrincipal UsuarioAutenticado usuario){
        if (usuario == null) throw new AccessDeniedException("Identidade autenticada necessária.");
        return pedidoService.cadastrarPedido(pedidoRequestDTO, usuario.id());
    }

    @PutMapping("/{id}")
    public PedidoResponseDTO editarPedido(@PathVariable Integer id, @RequestBody EditarPedidoRequestDTO editarPedidoRequestDTO,
            @RequestHeader(value = CABECALHO_VERSAO, required = false) String versao){
        return pedidoService.editarPedido(id, lerVersao(versao), editarPedidoRequestDTO);
    }

    @GetMapping()
    public List<PedidoResponseDTO> listarPedidos(@RequestParam(required = false) Integer numeroMesa){
        return pedidoService.listarPedidos(numeroMesa);
    }

    @PatchMapping("/{id}/finalizar")
    public PedidoResponseDTO finalizarPedido(@PathVariable Integer id,
            @RequestHeader(value = CABECALHO_VERSAO, required = false) String versao){
        return pedidoService.finalizarPedido(id, lerVersao(versao));
    }

    @DeleteMapping("/{id}")
    public void excluirPedido(@PathVariable Integer id,
            @RequestHeader(value = CABECALHO_VERSAO, required = false) String versao){
        pedidoService.excluirPedido(id, lerVersao(versao));
    }

    private long lerVersao(String versao) {
        if (versao == null) throw new RegraNegocioException("A versão do pedido é obrigatória.");
        try {
            long valor = Long.parseLong(versao);
            if (valor >= 0) return valor;
        } catch (NumberFormatException ignored) {
            // O cliente recebe a mesma mensagem para valores inválidos ou fora da faixa.
        }
        throw new RegraNegocioException("Versão do pedido inválida.");
    }
}
