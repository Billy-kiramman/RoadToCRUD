package org.utn.facturacion.dto;

import java.util.List;

public record FacturaEdicionDTO(
        Long id, Long numero, int puntoVentaNumero, String estado, boolean informada,
        Long clienteId, String clienteDenominacion,
        Long condicionIvaId, Long puntoVentaId, Long tipoMonedaId,
        Integer tipoComprobante,
        String observaciones, List<ItemDTO> detalles) {


    public record ItemDTO(ListaPrecioArticuloDTO listaPrecioArticulo, double precioUnitario, double cantidad) {}
}