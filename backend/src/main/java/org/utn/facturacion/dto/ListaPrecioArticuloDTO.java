package org.utn.facturacion.dto;

public record ListaPrecioArticuloDTO(Long id, Long listaPrecioId, Long articuloId, String codigo,
                                     String denominacion, String rubro, double precioVenta,
                                     double porcentajeDescuento, double precioFinal) {}