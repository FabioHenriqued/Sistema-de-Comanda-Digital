CREATE UNIQUE INDEX IF NOT EXISTS uq_pedido_mesa_em_aberto
    ON public.pedido (numero_mesa)
    WHERE status = 'EM_ABERTO';
