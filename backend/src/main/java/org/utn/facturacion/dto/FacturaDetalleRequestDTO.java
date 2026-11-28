package org.utn.facturacion.dto;

import lombok.*;
import jakarta.validation.constraints.*;

@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
public class FacturaDetalleRequestDTO {

    //SE CAMBIO ARTICULO ID ACA
    @NotNull(message = "El articulo es obligatorio")
    private Long listaPrecioArticuloId;

    @NotNull(message = "La cantidad debe ser obligatoria")
    @Min(value = 1, message = "La cantidad debe ser mayor a cero")
    private Integer cantidad;
}
