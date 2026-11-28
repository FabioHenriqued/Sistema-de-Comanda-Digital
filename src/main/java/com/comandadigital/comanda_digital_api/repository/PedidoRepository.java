package com.comandadigital.comanda_digital_api.repository;

import com.comandadigital.comanda_digital_api.entity.Pedido;
import com.comandadigital.comanda_digital_api.entity.StatusPedido;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface PedidoRepository extends JpaRepository<Pedido, Integer> {
    @Modifying(clearAutomatically = true)
    @Query("update Pedido p set p.versao = p.versao + 1 where p.id = :id and p.versao = :versao")
    int reservarVersao(@Param("id") Integer id, @Param("versao") Long versao);

    boolean existsByNumeroMesaAndStatus(
            Integer numeroMesa,
            StatusPedido status
    );

    boolean existsByUsuario_Id(Integer usuarioId);

    List<Pedido> findByStatusOrderByHoraAberturaAsc(StatusPedido statusPedido);

    List<Pedido> findByStatusAndNumeroMesa(StatusPedido statusPedido, Integer numeroMesa);
}
