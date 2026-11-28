package com.comandadigital.comanda_digital_api.service;

import com.comandadigital.comanda_digital_api.entity.*;
import com.comandadigital.comanda_digital_api.entity.requestdto.EditarPedidoRequestDTO;
import com.comandadigital.comanda_digital_api.entity.requestdto.ItemPedidoRequestDTO;
import com.comandadigital.comanda_digital_api.entity.requestdto.PedidoRequestDTO;
import com.comandadigital.comanda_digital_api.entity.responsedto.ItemPedidoResponseDTO;
import com.comandadigital.comanda_digital_api.entity.responsedto.PedidoResponseDTO;
import com.comandadigital.comanda_digital_api.exception.RecursoNaoEncontradoException;
import com.comandadigital.comanda_digital_api.exception.ConflitoVersaoPedidoException;
import com.comandadigital.comanda_digital_api.exception.RegraNegocioException;
import com.comandadigital.comanda_digital_api.repository.PedidoRepository;

import com.comandadigital.comanda_digital_api.repository.ProdutoRepository;
import com.comandadigital.comanda_digital_api.repository.UsuarioRepository;
import lombok.RequiredArgsConstructor;
import org.postgresql.util.PSQLException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class PedidoService {
    private static final String INDICE_MESA_EM_ABERTO = "uq_pedido_mesa_em_aberto";
    private static final String MESA_OCUPADA = "Esta mesa já possui um pedido em aberto.";
    private static final ZoneId FUSO_LANCHONETE = ZoneId.of("America/Fortaleza");
    private final PedidoRepository pedidoRepository;
    private final ProdutoRepository produtoRepository;
    private final UsuarioRepository usuarioRepository;

    @Transactional
    public PedidoResponseDTO cadastrarPedido(PedidoRequestDTO requestDTO, Integer usuarioAutenticadoId){
        if(requestDTO == null){
            throw new RegraNegocioException("Dados do pedido não informados");
        }

        Usuario usuario = usuarioRepository.findById(usuarioAutenticadoId)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Usuário autenticado não encontrado."));

        if(requestDTO.numeroMesa() == null || requestDTO.numeroMesa() <= 0){
            throw new RegraNegocioException("Numero da mesa invalido");
        }

        boolean pedidoAberto = pedidoRepository.existsByNumeroMesaAndStatus(requestDTO.numeroMesa(), StatusPedido.EM_ABERTO);

        if(pedidoAberto) {
            throw new RegraNegocioException(MESA_OCUPADA);
        }

        if(requestDTO.itens() == null || requestDTO.itens().isEmpty()){
            throw new RegraNegocioException("O pedido deve conter pelo menos um item");
        }

        Pedido pedido = new Pedido();

        pedido.setNumeroMesa(requestDTO.numeroMesa());
        pedido.setStatus(StatusPedido.EM_ABERTO);
        pedido.setHoraAbertura(LocalDateTime.now(FUSO_LANCHONETE).truncatedTo(ChronoUnit.MICROS));
        pedido.setUsuario(usuario);

        BigDecimal valorTotal = BigDecimal.ZERO;

        for(ItemPedidoRequestDTO itemPedidoRequestDTO : requestDTO.itens()) {
            if(itemPedidoRequestDTO == null){
                throw new RegraNegocioException("Item do pedido inválido");
            }

            if(itemPedidoRequestDTO.produtoId() == null){
                throw new RegraNegocioException("ID do produto não informado");
            }

            if(itemPedidoRequestDTO.quantidade() == null || itemPedidoRequestDTO.quantidade() <= 0){
                throw new RegraNegocioException("Quantidade inválida");
            }

            Produto produto = produtoRepository.findById(itemPedidoRequestDTO.produtoId()).orElseThrow(() -> new RecursoNaoEncontradoException("Produto não encontrado"));

            if(produto.isExcluido()) {
                throw new RecursoNaoEncontradoException("Produto indisponivel");
            }

            ItemPedido item = new ItemPedido();

            item.setPedido(pedido);
            item.setProduto(produto);
            item.setQuantidade(itemPedidoRequestDTO.quantidade());
            item.setPrecoUnitario(produto.getPrecoUnitario());

            BigDecimal subTotal = subtotal(item);

            valorTotal = valorTotal.add(subTotal);

            pedido.getItens().add(item);
        }

        pedido.setValorTotal(valorTotal);

        Pedido pedidoSalvo;
        try {
            pedidoSalvo = pedidoRepository.saveAndFlush(pedido);
        } catch (DataIntegrityViolationException ex) {
            for (Throwable causa = ex.getCause(); causa != null; causa = causa.getCause()) {
                if (causa instanceof PSQLException violacao
                        && "23505".equals(violacao.getSQLState())
                        && violacao.getServerErrorMessage() != null
                        && INDICE_MESA_EM_ABERTO.equals(violacao.getServerErrorMessage().getConstraint())) {
                    throw new RegraNegocioException(MESA_OCUPADA);
                }
            }
            throw ex;
        }

        return converterParaDTO(pedidoSalvo);
    }

    @Transactional
    public PedidoResponseDTO editarPedido(Integer id, long versao, EditarPedidoRequestDTO editarPedidoRequestDTO){
        Pedido pedido = reservarPedido(id, versao);

        if(pedido.getStatus() == StatusPedido.FINALIZADO){
            throw new RegraNegocioException("Não é possivel editar pedido ja finalizado");
        }

        if(editarPedidoRequestDTO == null || editarPedidoRequestDTO.itens() == null || editarPedidoRequestDTO.itens().isEmpty()){
            throw new RegraNegocioException("O pedido deve conter pelo menos um item");
        }

        Map<Integer, ItemPedido> existentes = new LinkedHashMap<>();
        pedido.getItens().stream().sorted(Comparator.comparing(ItemPedido::getId))
                .forEach(item -> existentes.put(item.getId(), item));
        // Clientes antigos identificam os itens por produto. Não consuma uma linha que
        // outra entrada do mesmo corpo identificou expressamente pelo ID do item.
        var idsInformados = editarPedidoRequestDTO.itens().stream()
                .filter(Objects::nonNull).map(ItemPedidoRequestDTO::itemId)
                .filter(Objects::nonNull).collect(Collectors.toSet());

        BigDecimal valorTotal = BigDecimal.ZERO;

        for(ItemPedidoRequestDTO pedidoRequestDTO : editarPedidoRequestDTO.itens()){
            if(pedidoRequestDTO == null || pedidoRequestDTO.quantidade() == null || pedidoRequestDTO.quantidade() <= 0){
                throw new RegraNegocioException("Quantidade de item deve ser maior que 0");
            }

            if(pedidoRequestDTO.produtoId() == null){
                throw new RegraNegocioException("ID não informado");
            }

            ItemPedido itemPedido;
            if (pedidoRequestDTO.itemId() != null) {
                itemPedido = existentes.remove(pedidoRequestDTO.itemId());
                if (itemPedido == null || !itemPedido.getProduto().getId().equals(pedidoRequestDTO.produtoId())) {
                    throw new RegraNegocioException("Item não corresponde ao pedido e ao produto informados.");
                }
            } else {
                Integer idExistente = existentes.values().stream()
                        .filter(item -> !idsInformados.contains(item.getId()))
                        .filter(item -> item.getProduto().getId().equals(pedidoRequestDTO.produtoId()))
                        .map(ItemPedido::getId).findFirst().orElse(null);
                itemPedido = existentes.remove(idExistente);
            }
            if (itemPedido == null) {
                Produto produto = produtoRepository.findById(pedidoRequestDTO.produtoId())
                        .orElseThrow(() -> new RecursoNaoEncontradoException("Produto não encontrado"));
                if (produto.isExcluido()) throw new RegraNegocioException("Produto indisponivel");

                itemPedido = new ItemPedido();
                itemPedido.setProduto(produto);
                itemPedido.setPedido(pedido);
                itemPedido.setPrecoUnitario(produto.getPrecoUnitario());
                pedido.getItens().add(itemPedido);
            }
            itemPedido.setQuantidade(pedidoRequestDTO.quantidade());
            valorTotal = valorTotal.add(subtotal(itemPedido));
        }

        pedido.getItens().removeIf(item -> existentes.containsKey(item.getId()));
        pedido.setValorTotal(valorTotal);

        Pedido pedidoEditado = pedidoRepository.saveAndFlush(pedido);

        return converterParaDTO(pedidoEditado);
    }

    @Transactional(readOnly = true)
    public List<PedidoResponseDTO> listarPedidos(Integer numeroMesa){
        List<Pedido> pedidosList;

        if(numeroMesa == null){
            pedidosList = pedidoRepository.findByStatusOrderByHoraAberturaAsc(StatusPedido.EM_ABERTO);
        } else {
            pedidosList = pedidoRepository.findByStatusAndNumeroMesa(StatusPedido.EM_ABERTO, numeroMesa);
        }

        return pedidosList.stream().map(this::converterParaDTO).toList();
    }

    @Transactional
    public PedidoResponseDTO finalizarPedido(Integer id, long versao) {
        Pedido pedido = reservarPedido(id, versao);

        if(pedido.getStatus() != StatusPedido.EM_ABERTO){
            throw new RegraNegocioException("Pedido já finalizado");
        }

        pedido.setStatus(StatusPedido.FINALIZADO);
        pedido.setHoraFechamento(LocalDateTime.now(FUSO_LANCHONETE).truncatedTo(ChronoUnit.MICROS));

        Pedido pedidoFinalizado = pedidoRepository.saveAndFlush(pedido);

        return converterParaDTO(pedidoFinalizado);
    }

    @Transactional
    public void excluirPedido(Integer id, long versao){
        Pedido anterior = buscarPedido(id);
        conferirVersao(anterior, versao);
        if (anterior.getStatus() != StatusPedido.EM_ABERTO) {
            throw new RegraNegocioException("Somente pedidos em aberto podem ser excluídos.");
        }
        pedidoRepository.delete(reservarPedido(anterior, versao));
    }

    private Pedido reservarPedido(Integer id, long versao) {
        Pedido anterior = buscarPedido(id);
        conferirVersao(anterior, versao);
        return reservarPedido(anterior, versao);
    }

    private Pedido buscarPedido(Integer id) {
        return pedidoRepository.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoException("Pedido não encontrado"));
    }

    private void conferirVersao(Pedido pedido, long versao) {
        if (pedido.getVersao() != versao) throw new ConflitoVersaoPedidoException();
    }

    private Pedido reservarPedido(Pedido anterior, long versao) {
        Integer id = anterior.getId();
        // Reserva a versão antes de tocar nos itens. O incremento é revertido se a transação falhar.
        if (pedidoRepository.reservarVersao(id, versao) != 1) {
            throw new ConflitoVersaoPedidoException();
        }
        return pedidoRepository.findById(id).orElseThrow(ConflitoVersaoPedidoException::new);
    }

    private PedidoResponseDTO converterParaDTO(Pedido pedido){
        List<ItemPedidoResponseDTO> itens = pedido.getItens().stream()
                .sorted(Comparator.comparing(ItemPedido::getId))
                .map(item -> new ItemPedidoResponseDTO(item.getProduto().getId(), item.getProduto().getNome(),
                        item.getQuantidade(), item.getPrecoUnitario(), item.getId()))
                .toList();

        return new PedidoResponseDTO(pedido.getUsuario().getId(), pedido.getUsuario().getNome(), pedido.getId(),
                pedido.getNumeroMesa(), pedido.getValorTotal(), pedido.getStatus(), itens, pedido.getVersao(),
                pedido.getHoraAbertura(), pedido.getHoraFechamento());
    }

    private BigDecimal subtotal(ItemPedido item) {
        return item.getPrecoUnitario().multiply(BigDecimal.valueOf(item.getQuantidade()));
    }
}
