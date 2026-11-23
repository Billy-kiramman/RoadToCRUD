package org.utn.facturacion.dto;

import java.util.List;

public record FacturaEdicionDTO(
        Long id, Long numero, int puntoVentaNumero, String estado, boolean informada,
        Long clienteId, String clienteDenominacion,
        Long condicionIvaId, Long puntoVentaId, Long tipoMonedaId, Long listaPrecioId,
        Integer tipoComprobante,
        String observaciones, List<ItemDTO> detalles) {

    public record ItemDTO(Long listaPrecioArticuloId, Long articuloId, String codigo,
                          String denominacion, double precioUnitario, double cantidad,
                          Long listaPrecioId) {}
}