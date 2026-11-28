package com.comandadigital.comanda_digital_api.controller;

import com.comandadigital.comanda_digital_api.entity.requestdto.ProdutoRequestDTO;
import com.comandadigital.comanda_digital_api.entity.responsedto.ProdutoResponseDTO;
import com.comandadigital.comanda_digital_api.service.ProdutoService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/produto")
@RequiredArgsConstructor
public class ProdutosController {

    private final ProdutoService produtoService;

    @PostMapping
    public ProdutoResponseDTO cadastrarProduto(@RequestBody ProdutoRequestDTO produto){
        return produtoService.criarProduto(produto);
    }

    @PutMapping("/{id}")
    public ProdutoResponseDTO editarProduto(@PathVariable Integer id, @RequestBody ProdutoRequestDTO produto){
        return produtoService.editarProduto(id, produto);
    }

    @DeleteMapping("/{id}")
    public void deletarProduto(@PathVariable Integer id){
        produtoService.excluirProduto(id);
    }

    @GetMapping
    public List<ProdutoResponseDTO> listarProduto(){
        return produtoService.listarProduto();
    }

}
