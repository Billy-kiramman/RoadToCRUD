package org.utn.facturacion.dto;

/** Un artículo en el contexto comercial de una lista (ListaPrecioArticulo). precioVenta es el precio NETO de esa lista. */
public record ListaPrecioArticuloDTO(Long id, Long listaPrecioId, Long articuloId, String codigo,
                                     String denominacion, String rubro, double precioVenta) {}