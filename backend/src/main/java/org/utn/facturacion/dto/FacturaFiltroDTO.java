package org.utn.facturacion.dto;

import java.util.Date;

public record FacturaFiltroDTO(Long numero, Date fechaDesde, Date fechaHasta,
                               Long clienteId, Boolean informada, String estado,
                               Double montoMinimo) {}