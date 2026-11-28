package com.comandadigital.comanda_digital_api;

import com.comandadigital.comanda_digital_api.entity.*;
import com.comandadigital.comanda_digital_api.entity.requestdto.*;
import com.comandadigital.comanda_digital_api.entity.responsedto.PedidoResponseDTO;
import com.comandadigital.comanda_digital_api.entity.responsedto.ProdutoResponseDTO;
import com.comandadigital.comanda_digital_api.exception.ConflitoVersaoPedidoException;
import com.comandadigital.comanda_digital_api.exception.RegraNegocioException;
import com.comandadigital.comanda_digital_api.repository.*;
import com.comandadigital.comanda_digital_api.service.JwtService;
import com.comandadigital.comanda_digital_api.service.PedidoService;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.transaction.TransactionDefinition;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.net.URI;
import java.net.http.*;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.*;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@TestPropertySource("classpath:/isolated-test.properties")
class PedidoConcorrenciaTests {
    @Autowired PedidoService service;
    @Autowired PedidoRepository pedidos;
    @Autowired ProdutoRepository produtos;
    @Autowired UsuarioRepository usuarios;
    @Autowired TransactionTemplate transacao;
    @Autowired JdbcTemplate jdbc;
    @Autowired JwtService jwt;
    @Autowired BCryptPasswordEncoder encoder;
    @Value("${api.security.token.secret}") String chaveJwtDeTeste;
    @LocalServerPort int porta;

    private final HttpClient http = HttpClient.newHttpClient();
    private final ObjectMapper json = new ObjectMapper();
    private final List<Integer> idsPedidos = new ArrayList<>();
    private final List<Integer> idsProdutos = new ArrayList<>();
    private Usuario usuario;
    private Usuario outraProprietaria;

    @BeforeEach
    void preparar() {
        assertEquals("comanda_digital_test", jdbc.queryForObject("select current_database()", String.class));
        usuario = criarProprietaria();
    }

    private Usuario criarProprietaria() {
        Usuario conta = new Usuario();
        conta.setNome("Proprietária de teste");
        conta.setEmail(UUID.randomUUID() + "@example.invalid");
        conta.setTipo(TipoUsuario.ADMIN);
        // A fixture não usa login por senha; o token é emitido pelo próprio serviço de teste.
        conta.setSenhaHash("conta-de-fixture-sem-login-por-senha");
        return usuarios.save(conta);
    }

    @AfterEach
    void limparFixtures() {
        idsPedidos.forEach(id -> pedidos.findById(id).ifPresent(pedidos::delete));
        idsProdutos.forEach(produtos::deleteById);
        if (usuario != null && usuario.getId() != null) usuarios.deleteById(usuario.getId());
        if (outraProprietaria != null) usuarios.deleteById(outraProprietaria.getId());
    }

    private int produto() {
        Produto produto = new Produto();
        produto.setNome("Teste F02 " + UUID.randomUUID());
        produto.setPrecoUnitario(new BigDecimal("3.00"));
        int id = produtos.save(produto).getId();
        idsProdutos.add(id);
        return id;
    }

    private PedidoResponseDTO pedido(int produto) {
        PedidoResponseDTO dto = service.cadastrarPedido(new PedidoRequestDTO(null, mesaDisponivel(),
                List.of(new ItemPedidoRequestDTO(produto, 2))), usuario.getId());
        idsPedidos.add(dto.pedidoId());
        return dto;
    }

    private int mesaDisponivel() {
        int mesa;
        do {
            mesa = ThreadLocalRandom.current().nextInt(1_000_000, 2_000_000);
        } while (pedidos.existsByNumeroMesaAndStatus(mesa, StatusPedido.EM_ABERTO));
        return mesa;
    }

    private EditarPedidoRequestDTO edicao(int produto, int quantidade) {
        return new EditarPedidoRequestDTO(List.of(new ItemPedidoRequestDTO(produto, quantidade)));
    }

    private HttpResponse<String> requisicao(String metodo, String caminho, String versao, String corpo) throws Exception {
        return requisicao(metodo, caminho, versao, corpo, usuario);
    }

    private HttpResponse<String> requisicao(String metodo, String caminho, String versao, String corpo, Usuario conta) throws Exception {
        return requisicaoComToken(metodo, "/api/pedido" + caminho, versao, corpo,
                conta == null ? null : jwt.gerarToken(conta));
    }

    private HttpResponse<String> requisicaoComToken(String metodo, String caminho, String versao, String corpo, String token)
            throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://localhost:" + porta + caminho))
                .timeout(Duration.ofSeconds(10));
        if (token != null) request.header("Authorization", "Bearer " + token);
        if (versao != null) request.header("X-Pedido-Versao", versao);
        if (corpo != null) request.header("Content-Type", "application/json");
        return http.send(request.method(metodo, corpo == null ? HttpRequest.BodyPublishers.noBody()
                : HttpRequest.BodyPublishers.ofString(corpo)).build(), HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void retornaVersaoEIncrementaNaTrocaDeItemComMesmoTotal() throws Exception {
        int original = produto();
        int substituto = produto();
        PedidoResponseDTO inicial = pedido(original);
        assertEquals(0L, inicial.versao());
        var lista = requisicao("GET", "?numeroMesa=" + inicial.numeroMesa(), null, null);
        assertEquals(200, lista.statusCode());
        assertEquals(inicial.versao().longValue(), json.readTree(lista.body()).get(0).get("versao").asLong());

        String caminho = "/" + inicial.pedidoId();
        String corpo = json.writeValueAsString(edicao(substituto, 2));
        var alterado = requisicao("PUT", caminho, inicial.versao().toString(), corpo);
        assertEquals(200, alterado.statusCode());
        PedidoResponseDTO atual = json.readValue(alterado.body(), PedidoResponseDTO.class);
        assertTrue(atual.versao() > inicial.versao());
        assertEquals(0, inicial.valorTotal().compareTo(atual.valorTotal()));
        assertEquals(substituto, atual.itens().getFirst().produtoId());
        assertEquals(409, requisicao("PUT", caminho, inicial.versao().toString(),
                json.writeValueAsString(edicao(original, 9))).statusCode());
        assertEquals(409, requisicao("DELETE", caminho, inicial.versao().toString(), null).statusCode());
        assertEquals(409, requisicao("PATCH", caminho + "/finalizar", inicial.versao().toString(), null).statusCode());
        assertEquals(atual, service.listarPedidos(inicial.numeroMesa()).getFirst());
    }

    @Test
    void validaCabecalhoEmTodasAsMutacoesETrataPedidoAusente() throws Exception {
        int produto = produto();
        PedidoResponseDTO dto = pedido(produto);
        String caminho = "/" + dto.pedidoId();
        String corpo = json.writeValueAsString(edicao(produto, 4));
        for (String versao : Arrays.asList(null, "texto", "-1", "9223372036854775808")) {
            assertEquals(400, requisicao("PUT", caminho, versao, corpo).statusCode());
            assertEquals(400, requisicao("DELETE", caminho, versao, null).statusCode());
            assertEquals(400, requisicao("PATCH", caminho + "/finalizar", versao, null).statusCode());
        }
        assertEquals(dto, service.listarPedidos(dto.numeroMesa()).getFirst());
        assertEquals(200, requisicao("DELETE", caminho, dto.versao().toString(), null).statusCode());
        assertEquals(404, requisicao("PUT", caminho, dto.versao().toString(), corpo).statusCode());
        assertEquals(404, requisicao("DELETE", caminho, dto.versao().toString(), null).statusCode());
        assertEquals(404, requisicao("PATCH", caminho + "/finalizar", dto.versao().toString(), null).statusCode());
    }

    @Test
    void erroDeValidacaoReverteReservaEAlteracoesParciais() throws Exception {
        int produto = produto();
        PedidoResponseDTO dto = pedido(produto);
        var invalida = new EditarPedidoRequestDTO(List.of(
                new ItemPedidoRequestDTO(produto, 9), new ItemPedidoRequestDTO(produto, 0)));
        assertEquals(400, requisicao("PUT", "/" + dto.pedidoId(), dto.versao().toString(),
                json.writeValueAsString(invalida)).statusCode());
        assertEquals(dto, service.listarPedidos(dto.numeroMesa()).getFirst());
    }

    @Test
    void preservaPrecoEIdentidadeAoEditarEFinalizarAposReajuste() {
        int principal = produto();
        int adicional = produto();
        reajustarProduto(adicional, "0.10", false);
        PedidoResponseDTO inicial = pedido(principal);
        var item = inicial.itens().getFirst();
        conferirValor("6.00", inicial.valorTotal());
        var abertura = pedidos.findById(inicial.pedidoId()).orElseThrow().getHoraAbertura();

        reajustarProduto(principal, "4.07", false);
        conferirValor("6.00", service.listarPedidos(inicial.numeroMesa()).getFirst().valorTotal());
        conferirValor("8.14", pedido(principal).valorTotal());

        var alterado = service.editarPedido(inicial.pedidoId(), inicial.versao(), new EditarPedidoRequestDTO(List.of(
                new ItemPedidoRequestDTO(principal, 3, item.itemId()), new ItemPedidoRequestDTO(adicional, 3))));
        assertTrue(alterado.versao() > inicial.versao());
        assertEquals(item.itemId(), alterado.itens().getFirst().itemId());
        conferirValor("3.00", alterado.itens().getFirst().precoUnitario());
        conferirValor("0.10", alterado.itens().getLast().precoUnitario());
        conferirValor("9.30", alterado.valorTotal());
        assertThrows(ConflitoVersaoPedidoException.class, () ->
                service.editarPedido(inicial.pedidoId(), inicial.versao(), edicao(principal, 9)));

        var removido = service.editarPedido(alterado.pedidoId(), alterado.versao(),
                new EditarPedidoRequestDTO(List.of(new ItemPedidoRequestDTO(principal, 3, item.itemId()))));
        assertEquals(1, removido.itens().size());
        conferirValor("9.00", removido.valorTotal());
        var encerrado = service.finalizarPedido(removido.pedidoId(), removido.versao());
        assertEquals(StatusPedido.FINALIZADO, encerrado.status());
        assertEquals(removido.itens(), encerrado.itens());
        assertEquals(inicial.usuarioId(), encerrado.usuarioId());
        reajustarProduto(principal, "8.99", false);
        Pedido persistido = pedidos.findById(inicial.pedidoId()).orElseThrow();
        assertEquals(abertura, persistido.getHoraAbertura());
        conferirValor("9.00", persistido.getValorTotal());
        conferirValor("3.00", jdbc.queryForObject("select preco_unitario from item_pedido where id = ?",
                BigDecimal.class, item.itemId()));
    }

    @Test
    void permiteManterEAlterarItemInativoMasImpedeNovaInclusao() {
        int principal = produto();
        int adicional = produto();
        PedidoResponseDTO inicial = pedido(principal);
        var linha = inicial.itens().getFirst();
        reajustarProduto(principal, "10.00", true);

        var mantido = service.editarPedido(inicial.pedidoId(), inicial.versao(), new EditarPedidoRequestDTO(List.of(
                new ItemPedidoRequestDTO(principal, 4, linha.itemId()), new ItemPedidoRequestDTO(adicional, 1))));
        assertEquals(linha.itemId(), mantido.itens().getFirst().itemId());
        conferirValor("15.00", mantido.valorTotal());
        var removido = service.editarPedido(mantido.pedidoId(), mantido.versao(), edicao(adicional, 1));
        assertThrows(com.comandadigital.comanda_digital_api.exception.RegraNegocioException.class, () ->
                service.editarPedido(removido.pedidoId(), removido.versao(), edicao(principal, 1)));
        assertEquals(removido, service.listarPedidos(removido.numeroMesa()).getFirst());

        reajustarProduto(principal, "10.00", false);
        var reincluido = service.editarPedido(removido.pedidoId(), removido.versao(), edicao(principal, 1));
        assertNotEquals(linha.itemId(), reincluido.itens().getFirst().itemId());
        conferirValor("10.00", reincluido.valorTotal());
    }

    @Test
    void precoEnviadoPeloClienteNaoSubstituiPrecoRegistrado() throws Exception {
        int produto = produto();
        var inicial = pedido(produto);
        var item = inicial.itens().getFirst();
        reajustarProduto(produto, "4.07", false);
        var resposta = requisicao("PUT", "/" + inicial.pedidoId(), inicial.versao().toString(),
                """
                {"itens":[{"produtoId":%d,"itemId":%d,"quantidade":3,"precoUnitario":0.01}],"valorTotal":0.03}
                """.formatted(produto, item.itemId()));
        assertTrue(resposta.statusCode() == 200 || resposta.statusCode() == 400);
        var atual = service.listarPedidos(inicial.numeroMesa()).getFirst();
        conferirValor("3.00", atual.itens().getFirst().precoUnitario());
        conferirValor(resposta.statusCode() == 200 ? "9.00" : "6.00", atual.valorTotal());
    }

    private void reajustarProduto(int id, String preco, boolean inativo) {
        Produto produto = produtos.findById(id).orElseThrow();
        produto.setPrecoUnitario(new BigDecimal(preco));
        produto.setExcluido(inativo);
        produtos.saveAndFlush(produto);
    }

    private void conferirValor(String esperado, BigDecimal obtido) {
        assertEquals(0, new BigDecimal(esperado).compareTo(obtido));
    }

    @Test
    void protegeCamposGerenciadosDoProdutoEValidaPrecisao() throws Exception {
        String token = jwt.gerarToken(usuario);
        var resposta = requisicaoComToken("POST", "/api/produto", null,
                """
                {"nome":"Produto de teste","precoUnitario":15.00,"excluido":true}
                """, token);
        assertEquals(200, resposta.statusCode());
        var produto = json.readValue(resposta.body(), ProdutoResponseDTO.class);
        idsProdutos.add(produto.id());
        assertFalse(produtos.findById(produto.id()).orElseThrow().isExcluido());

        String nomeEditado = "Produto editado " + UUID.randomUUID();
        String edicao = """
                {"nome":"%s","precoUnitario":18.20,"id":%d,"excluido":true}
                """.formatted(nomeEditado, Integer.MAX_VALUE);
        assertEquals(200, requisicaoComToken("PUT", "/api/produto/" + produto.id(), null, edicao, token).statusCode());
        long quantidadeAntes = produtos.count();
        String nomeRejeitado = "Produto rejeitado " + UUID.randomUUID();
        for (String preco : List.of("0.001", "15.999", "0", "-1", "1e36")) {
            String corpo = """
                    {"nome":"%s","precoUnitario":%s}
                    """.formatted(nomeRejeitado, preco);
            assertEquals(400, requisicaoComToken("POST", "/api/produto", null, corpo, token).statusCode());
            assertEquals(400, requisicaoComToken("PUT", "/api/produto/" + produto.id(), null, corpo, token).statusCode());
            assertEquals(quantidadeAntes, produtos.count());
            var persistido = produtos.findById(produto.id()).orElseThrow();
            assertEquals(nomeEditado, persistido.getNome());
            assertFalse(persistido.isExcluido());
            conferirValor("18.20", persistido.getPrecoUnitario());
        }
    }

    @Test
    void duasProprietariasNaoCriamPedidosAbertosParaAMesmaMesa() throws Exception {
        outraProprietaria = criarProprietaria();
        int produto = produto();
        int mesa = mesaDisponivel();
        var corpo = new PedidoRequestDTO(null, mesa, List.of(new ItemPedidoRequestDTO(produto, 2)));
        var leituras = new CyclicBarrier(2);
        try {
            try (var executor = Executors.newFixedThreadPool(2)) {
                var primeira = executor.submit(() -> tentarCriar(corpo, mesa, usuario, leituras));
                var segunda = executor.submit(() -> tentarCriar(corpo, mesa, outraProprietaria, leituras));
                var resultados = List.of(primeira.get(20, TimeUnit.SECONDS), segunda.get(20, TimeUnit.SECONDS));
                assertEquals(1L, resultados.stream().filter(Boolean::booleanValue).count(),
                        "Somente uma das proprietárias deve conseguir abrir o pedido");
                assertEquals(1, jdbc.queryForObject(
                        "select count(*) from pedido where numero_mesa = ? and status = 'EM_ABERTO'", Integer.class, mesa));
                assertEquals(1, jdbc.queryForObject("""
                        select count(*) from item_pedido i left join pedido p on p.id = i.pedido_id
                        where i.produto_id = ? and p.numero_mesa = ?
                        """, Integer.class, produto, mesa));
                assertEquals(0, jdbc.queryForObject("""
                        select count(*) from item_pedido i left join pedido p on p.id = i.pedido_id
                        where i.produto_id = ? and p.id is null
                        """, Integer.class, produto));
            }
        } finally {
            idsPedidos.addAll(jdbc.queryForList("""
                    select id from pedido where numero_mesa = ? and usuario_id in (?, ?)
                    """, Integer.class, mesa, usuario.getId(), outraProprietaria.getId()));
        }
    }

    private boolean tentarCriar(PedidoRequestDTO corpo, int mesa, Usuario conta, CyclicBarrier leituras) {
        var snapshot = new TransactionTemplate(transacao.getTransactionManager());
        snapshot.setIsolationLevel(TransactionDefinition.ISOLATION_REPEATABLE_READ);
        try {
            snapshot.executeWithoutResult(status -> {
                // As duas transações precisam observar a mesa livre antes de qualquer gravação.
                assertFalse(pedidos.existsByNumeroMesaAndStatus(mesa, StatusPedido.EM_ABERTO));
                try {
                    leituras.await(10, TimeUnit.SECONDS);
                } catch (InterruptedException ex) {
                    Thread.currentThread().interrupt();
                    throw new AssertionError("Criação concorrente interrompida", ex);
                } catch (BrokenBarrierException | TimeoutException ex) {
                    throw new AssertionError("As duas transações não chegaram à barreira", ex);
                }
                service.cadastrarPedido(corpo, conta.getId());
            });
            return true;
        } catch (RegraNegocioException rejeitado) {
            assertEquals("Esta mesa já possui um pedido em aberto.", rejeitado.getMessage());
            return false;
        }
    }

    @Test
    void proprietariasPodemCriarPedidosConcorrentesEmMesasDiferentes() throws Exception {
        outraProprietaria = criarProprietaria();
        int produto = produto();
        int primeiraMesa = mesaDisponivel();
        int segundaMesa = mesaDisponivel();
        while (segundaMesa == primeiraMesa) segundaMesa = mesaDisponivel();
        int outraMesa = segundaMesa;
        var itens = List.of(new ItemPedidoRequestDTO(produto, 1));
        var leituras = new CyclicBarrier(2);
        try {
            try (var executor = Executors.newFixedThreadPool(2)) {
                var primeira = executor.submit(() -> tentarCriar(
                        new PedidoRequestDTO(null, primeiraMesa, itens), primeiraMesa, usuario, leituras));
                var segunda = executor.submit(() -> tentarCriar(
                        new PedidoRequestDTO(null, outraMesa, itens), outraMesa, outraProprietaria, leituras));
                assertTrue(primeira.get(20, TimeUnit.SECONDS));
                assertTrue(segunda.get(20, TimeUnit.SECONDS));
            }
        } finally {
            idsPedidos.addAll(jdbc.queryForList(
                    "select id from pedido where usuario_id in (?, ?)", Integer.class,
                    usuario.getId(), outraProprietaria.getId()));
        }
        assertEquals(2, idsPedidos.size());
    }

    @Test
    void criacaoPelaApiInformaMesaOcupada() throws Exception {
        int produto = produto();
        var existente = pedido(produto);
        var corpo = new PedidoRequestDTO(null, existente.numeroMesa(), List.of(new ItemPedidoRequestDTO(produto, 1)));
        var resposta = requisicao("POST", "", null, json.writeValueAsString(corpo));
        assertEquals(400, resposta.statusCode());
        assertEquals("Esta mesa já possui um pedido em aberto.", resposta.body());
    }

    @Test
    void mesaPodeReceberNovoPedidoDepoisDaFinalizacao() {
        int produto = produto();
        var anterior = pedido(produto);
        service.finalizarPedido(anterior.pedidoId(), anterior.versao());
        var novo = service.cadastrarPedido(new PedidoRequestDTO(null, anterior.numeroMesa(),
                List.of(new ItemPedidoRequestDTO(produto, 1))), usuario.getId());
        idsPedidos.add(novo.pedidoId());
        assertNotEquals(anterior.pedidoId(), novo.pedidoId());
        assertEquals(1, jdbc.queryForObject(
                "select count(*) from pedido where numero_mesa = ? and status = 'EM_ABERTO'",
                Integer.class, anterior.numeroMesa()));
        assertTrue(pedidos.existsById(anterior.pedidoId()));
        service.finalizarPedido(novo.pedidoId(), novo.versao());
        assertEquals(2, jdbc.queryForObject(
                "select count(*) from pedido where id in (?, ?) and numero_mesa = ? and status = 'FINALIZADO'",
                Integer.class, anterior.pedidoId(), novo.pedidoId(), anterior.numeroMesa()));
    }

    @Test
    void mesaPodeReceberNovoPedidoDepoisDaExclusao() {
        int produto = produto();
        var anterior = pedido(produto);
        service.excluirPedido(anterior.pedidoId(), anterior.versao());
        var novo = service.cadastrarPedido(new PedidoRequestDTO(null, anterior.numeroMesa(),
                List.of(new ItemPedidoRequestDTO(produto, 1))), usuario.getId());
        idsPedidos.add(novo.pedidoId());
        assertNotEquals(anterior.pedidoId(), novo.pedidoId());
        assertFalse(pedidos.existsById(anterior.pedidoId()));
        assertEquals(1, jdbc.queryForObject(
                "select count(*) from item_pedido where produto_id = ?", Integer.class, produto));
    }

    @Test
    void regressaoDePrecoDeQuinzeParaDezoitoReais() {
        int principal = produto();
        int adicional = produto();
        reajustarProduto(principal, "15.00", false);
        reajustarProduto(adicional, "6.00", false);
        var inicial = pedido(principal);
        var itemOriginal = inicial.itens().getFirst();
        conferirValor("30.00", inicial.valorTotal());

        reajustarProduto(principal, "18.00", false);
        conferirValor("30.00", service.listarPedidos(inicial.numeroMesa()).getFirst().valorTotal());
        var editado = service.editarPedido(inicial.pedidoId(), inicial.versao(), edicao(principal, 3));
        conferirValor("45.00", editado.valorTotal());
        assertEquals(itemOriginal.itemId(), editado.itens().getFirst().itemId());
        var comAdicional = service.editarPedido(editado.pedidoId(), editado.versao(),
                new EditarPedidoRequestDTO(List.of(new ItemPedidoRequestDTO(principal, 3, itemOriginal.itemId()),
                        new ItemPedidoRequestDTO(adicional, 1))));
        conferirValor("6.00", comAdicional.itens().getLast().precoUnitario());
        conferirValor("51.00", comAdicional.valorTotal());
        conferirValor("36.00", pedido(principal).valorTotal());
    }

    private enum Operacao { EDITAR, EXCLUIR, FINALIZAR }

    @Test
    void usaAutoriaDoJwtEPreservaAutoriaNaGestaoCompartilhada() throws Exception {
        outraProprietaria = criarProprietaria();
        int produto = produto();
        var primeiro = cadastrarPelaApi(usuario, outraProprietaria.getId(), produto);
        var segundo = cadastrarPelaApi(outraProprietaria, null, produto);
        assertEquals(usuario.getId(), primeiro.usuarioId());
        assertEquals(outraProprietaria.getId(), segundo.usuarioId());

        String caminho = "/" + primeiro.pedidoId();
        var alteracao = requisicao("PUT", caminho, primeiro.versao().toString(),
                json.writeValueAsString(edicao(produto, 3)), outraProprietaria);
        assertEquals(200, alteracao.statusCode());
        var alterado = json.readValue(alteracao.body(), PedidoResponseDTO.class);
        assertEquals(usuario.getId(), alterado.usuarioId());
        var finalizacao = requisicao("PATCH", caminho + "/finalizar", alterado.versao().toString(),
                null, outraProprietaria);
        assertEquals(200, finalizacao.statusCode());
        assertEquals(usuario.getId(), json.readValue(finalizacao.body(), PedidoResponseDTO.class).usuarioId());
    }

    private PedidoResponseDTO cadastrarPelaApi(Usuario conta, Integer idLegado, int produto) throws Exception {
        var corpo = new PedidoRequestDTO(idLegado, mesaDisponivel(), List.of(new ItemPedidoRequestDTO(produto, 2)));
        var resposta = requisicao("POST", "", null, json.writeValueAsString(corpo), conta);
        assertEquals(200, resposta.statusCode());
        var dto = json.readValue(resposta.body(), PedidoResponseDTO.class);
        idsPedidos.add(dto.pedidoId());
        return dto;
    }

    @Test
    void rejeitaExclusaoDeFinalizadoEPreservaTodosOsDados() throws Exception {
        int produto = produto();
        var inicial = pedido(produto);
        String caminho = "/" + inicial.pedidoId();
        assertEquals(401, requisicao("DELETE", caminho, inicial.versao().toString(), null, null).statusCode());
        var finalizado = service.finalizarPedido(inicial.pedidoId(), inicial.versao());
        String versao = finalizado.versao().toString();

        var exclusao = requisicao("DELETE", caminho, versao, null);
        assertEquals(400, exclusao.statusCode());
        assertEquals("Somente pedidos em aberto podem ser excluídos.", exclusao.body());
        assertEquals(409, requisicao("DELETE", caminho, inicial.versao().toString(), null).statusCode());
        assertEquals(400, requisicao("PUT", caminho, versao, json.writeValueAsString(edicao(produto, 3))).statusCode());
        assertEquals(400, requisicao("PATCH", caminho + "/finalizar", versao, null).statusCode());

        var persistido = pedidos.findById(inicial.pedidoId()).orElseThrow();
        assertEquals(StatusPedido.FINALIZADO, persistido.getStatus());
        assertEquals(finalizado.versao(), persistido.getVersao());
        assertEquals(finalizado.usuarioId(), persistido.getUsuario().getId());
        assertEquals(0, finalizado.valorTotal().compareTo(persistido.getValorTotal()));
        var linha = finalizado.itens().getFirst();
        assertEquals(1L, jdbc.queryForObject("""
                select count(*) from item_pedido
                where id = ? and pedido_id = ? and quantidade = ? and preco_unitario = ?
                """, Long.class, linha.itemId(), inicial.pedidoId(), linha.quantidade(), linha.precoUnitario()));
    }

    @Test
    void distingueLoginInvalidoETokenInvalidoDeFaltaDePermissao() throws Exception {
        String senhaDeFixture = UUID.randomUUID().toString();
        usuario.setSenhaHash(encoder.encode(senhaDeFixture));
        usuarios.saveAndFlush(usuario);
        String corpo = json.writeValueAsString(Map.of("email", usuario.getEmail(), "senha", senhaDeFixture));
        var login = requisicaoComToken("POST", "/auth/login", null, corpo, null);
        assertEquals(200, login.statusCode());
        String token = json.readTree(login.body()).get("token").asString();
        assertEquals(200, requisicaoComToken("GET", "/api/pedido", null, null, token).statusCode());
        assertEquals(401, requisicaoComToken("POST", "/auth/login", null,
                json.writeValueAsString(Map.of("email", usuario.getEmail(), "senha", "invalida")), null).statusCode());
        assertEquals(401, requisicaoComToken("GET", "/api/pedido", null, null, null).statusCode());
        assertEquals(401, requisicaoComToken("GET", "/api/pedido", null, null, "invalido").statusCode());
        int inicioAssinatura = token.lastIndexOf('.') + 1;
        String assinaturaAlterada = token.substring(0, inicioAssinatura)
                + (token.charAt(inicioAssinatura) == 'A' ? 'B' : 'A') + token.substring(inicioAssinatura + 1);
        assertEquals(401, requisicaoComToken("GET", "/api/pedido", null, null, assinaturaAlterada).statusCode());
        var expirado = Jwts.builder().subject(usuario.getEmail()).claim("id", usuario.getId())
                .claim("tipo", usuario.getTipo().name()).expiration(Date.from(Instant.now().minusSeconds(60)))
                .signWith(Keys.hmacShaKeyFor(Decoders.BASE64.decode(chaveJwtDeTeste))).compact();
        assertEquals(401, requisicaoComToken("GET", "/api/pedido", null, null, expirado).statusCode());

        usuario.setTipo(TipoUsuario.FUNCIONARIO);
        usuarios.saveAndFlush(usuario);
        String tokenFuncionario = jwt.gerarToken(usuario);
        assertEquals(200, requisicaoComToken("GET", "/api/pedido", null, null, tokenFuncionario).statusCode());
        assertEquals(403, requisicaoComToken("GET", "/api/usuario", null, null, tokenFuncionario).statusCode());
    }

    @Test
    void expoeDatasLocaisEConservaAberturaNaEdicaoEFinalizacao() throws Exception {
        int produto = produto();
        var inicial = pedido(produto);
        assertNotNull(inicial.horaAbertura());
        assertNull(inicial.horaFechamento());
        var lista = requisicao("GET", "?numeroMesa=" + inicial.numeroMesa(), null, null);
        assertEquals(200, lista.statusCode());
        var item = json.readTree(lista.body()).get(0);
        assertTrue(item.get("horaAbertura").isString());
        assertEquals(inicial.horaAbertura(), LocalDateTime.parse(item.get("horaAbertura").asString()));
        assertTrue(item.get("horaFechamento") == null || item.get("horaFechamento").isNull());

        var editado = service.editarPedido(inicial.pedidoId(), inicial.versao(), edicao(produto, 3));
        assertEquals(inicial.horaAbertura(), editado.horaAbertura());
        assertNull(editado.horaFechamento());
        var resposta = requisicao("PATCH", "/" + editado.pedidoId() + "/finalizar", editado.versao().toString(), null);
        assertEquals(200, resposta.statusCode());
        var finalizado = json.readTree(resposta.body());
        assertEquals(inicial.horaAbertura(), LocalDateTime.parse(finalizado.get("horaAbertura").asString()));
        var fechamento = LocalDateTime.parse(finalizado.get("horaFechamento").asString());
        assertFalse(fechamento.isBefore(inicial.horaAbertura()));
        assertEquals(fechamento, pedidos.findById(inicial.pedidoId()).orElseThrow().getHoraFechamento());
    }

    @Test
    void apenasUmaOperacaoConcorreComSucessoSobreAMesmaVersao() throws Exception {
        int produto = produto();
        List<List<Operacao>> pares = List.of(
                List.of(Operacao.EDITAR, Operacao.EDITAR),
                List.of(Operacao.EDITAR, Operacao.EXCLUIR),
                List.of(Operacao.EDITAR, Operacao.FINALIZAR),
                List.of(Operacao.FINALIZAR, Operacao.FINALIZAR),
                List.of(Operacao.EXCLUIR, Operacao.EXCLUIR),
                List.of(Operacao.EXCLUIR, Operacao.FINALIZAR));
        try (ExecutorService executor = Executors.newFixedThreadPool(2)) {
            for (List<Operacao> par : pares) {
                PedidoResponseDTO inicial = pedido(produto);
                CyclicBarrier leituras = new CyclicBarrier(2);
                Future<Boolean> primeira = executor.submit(() -> executar(inicial, produto, par.get(0), 3, leituras));
                Future<Boolean> segunda = executor.submit(() -> executar(inicial, produto, par.get(1), 4, leituras));
                boolean ganhouPrimeira = primeira.get(20, TimeUnit.SECONDS);
                assertNotEquals(ganhouPrimeira, segunda.get(20, TimeUnit.SECONDS), par.toString());

                Operacao vencedora = par.get(ganhouPrimeira ? 0 : 1);
                Pedido atual = pedidos.findById(inicial.pedidoId()).orElse(null);
                if (vencedora == Operacao.EXCLUIR) {
                    assertNull(atual);
                    assertEquals(0L, jdbc.queryForObject("select count(*) from item_pedido where pedido_id = ?",
                            Long.class, inicial.pedidoId()));
                } else {
                    assertNotNull(atual);
                    assertTrue(atual.getVersao() > inicial.versao());
                    assertEquals(vencedora == Operacao.FINALIZAR ? StatusPedido.FINALIZADO : StatusPedido.EM_ABERTO,
                            atual.getStatus());
                    int quantidade = vencedora == Operacao.EDITAR ? (ganhouPrimeira ? 3 : 4) : 2;
                    assertEquals(quantidade, jdbc.queryForObject("select quantidade from item_pedido where pedido_id = ?",
                            Integer.class, inicial.pedidoId()));
                    assertEquals(0, atual.getValorTotal().compareTo(BigDecimal.valueOf(3L * quantidade)));
                }
            }
        }
    }

    private boolean executar(PedidoResponseDTO inicial, int produto, Operacao operacao, int quantidade,
                             CyclicBarrier leituras) {
        try {
            transacao.executeWithoutResult(status -> {
                int id = inicial.pedidoId();
                long versao = inicial.versao();
                assertEquals(versao, pedidos.findById(id).orElseThrow().getVersao().longValue());
                try {
                    leituras.await(10, TimeUnit.SECONDS);
                } catch (InterruptedException ex) {
                    Thread.currentThread().interrupt();
                    throw new AssertionError("Transação concorrente interrompida", ex);
                } catch (BrokenBarrierException | TimeoutException ex) {
                    throw new AssertionError("As duas transações não chegaram à barreira", ex);
                }
                switch (operacao) {
                    case EDITAR -> service.editarPedido(id, versao, edicao(produto, quantidade));
                    case EXCLUIR -> service.excluirPedido(id, versao);
                    case FINALIZAR -> service.finalizarPedido(id, versao);
                }
            });
            return true;
        } catch (ConflitoVersaoPedidoException conflito) {
            return false;
        }
    }
}
