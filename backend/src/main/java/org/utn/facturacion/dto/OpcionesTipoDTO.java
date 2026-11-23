package org.utn.facturacion.dto;

import java.util.List;


public record OpcionesTipoDTO(boolean elegible, int sugerido, List<TipoComprobanteDTO> opciones) {}