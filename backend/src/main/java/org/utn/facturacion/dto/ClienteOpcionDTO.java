package org.utn.facturacion.dto;

public record ClienteOpcionDTO(Long id, String denominacion, String cuitCuil,
                               Long listaPrecioId, Long condicionIvaId) {}