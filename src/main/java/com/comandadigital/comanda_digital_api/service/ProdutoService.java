package com.comandadigital.comanda_digital_api.service;

import com.comandadigital.comanda_digital_api.entity.Produto;
import com.comandadigital.comanda_digital_api.entity.requestdto.ProdutoRequestDTO;
import com.comandadigital.comanda_digital_api.entity.responsedto.ProdutoResponseDTO;
import com.comandadigital.comanda_digital_api.exception.RecursoNaoEncontradoException;
import com.comandadigital.comanda_digital_api.exception.RegraNegocioException;
import com.comandadigital.comanda_digital_api.repository.ProdutoRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.util.List;

import java.math.BigDecimal;
import java.math.RoundingMode;

@Service
@RequiredArgsConstructor
public class ProdutoService {
    private final ProdutoRepository produtoRepository;

    public ProdutoResponseDTO criarProduto(ProdutoRequestDTO dados){
        Produto produto = new Produto();
        preencherProduto(produto, dados);
        Produto produtoCriado = produtoRepository.save(produto);

        return converterParaDTO(produtoCriado);
    }

    public ProdutoResponseDTO editarProduto(Integer id, ProdutoRequestDTO dados){

        Produto produto = produtoRepository.findById(id).orElseThrow(() -> new RecursoNaoEncontradoException("Produto não encontrado"));

        preencherProduto(produto, dados);
        Produto produtoEditado = produtoRepository.save(produto);
        return converterParaDTO(produtoEditado);
    }

    private void preencherProduto(Produto produto, ProdutoRequestDTO dados) {
        if (dados.nome() == null || dados.nome().isBlank()){
            throw new RegraNegocioException("O nome é obrigatório");
        }

        BigDecimal preco = dados.precoUnitario();
        if (preco == null || preco.signum() <= 0){
            throw new RegraNegocioException("O preço tem que ser maior que 0");
        }

        if (preco.precision() - (long) preco.scale() > 36) {
            throw new RegraNegocioException("O preço ultrapassa o limite permitido");
        }
        if (preco.stripTrailingZeros().scale() > 2) {
            throw new RegraNegocioException("Informe um preço com até duas casas decimais");
        }
        produto.setNome(dados.nome());
        produto.setPrecoUnitario(preco.setScale(2, RoundingMode.UNNECESSARY));
    }

    public void excluirProduto(Integer id){
        Produto produto = produtoRepository.findById(id).orElseThrow(() -> new RecursoNaoEncontradoException("Produto não encontrado"));

        produto.setExcluido(true);

        produtoRepository.save(produto);
    }

    public List<ProdutoResponseDTO> listarProduto(){
        return produtoRepository.findByExcluidoFalse().stream().map(this::converterParaDTO).toList();
    }

    private ProdutoResponseDTO converterParaDTO(Produto produto){
        return new ProdutoResponseDTO(produto.getId(), produto.getNome(), produto.getPrecoUnitario());
    }
}
