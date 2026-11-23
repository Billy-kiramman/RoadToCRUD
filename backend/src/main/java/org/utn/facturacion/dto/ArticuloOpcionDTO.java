package org.utn.facturacion.dto;

public record ArticuloOpcionDTO(Long listaPrecioArticuloId, Long articuloId, String codigo,
                                String denominacion, String rubro, Double precioVenta) {}