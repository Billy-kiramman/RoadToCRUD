package org.utn.facturacion.dto;

import lombok.*;
import jakarta.validation.constraints.*;
import java.util.List;

@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
public class FacturaRequestDTO {
    private Long clienteId;

    @NotNull(message = "La condicion IVA es obligatoria")
    private Long condicionIvaId;

    @NotNull(message = "El punto de venta es obligatorio")
    private Long puntoVentaId;

    @NotNull(message = "El tipo de moneda es obligatirio")
    private Long tipoMonedaId;

    private String observaciones;

    @NotEmpty(message = "Debe existir al menos un detalle")
    private List<FacturaDetalleRequestDTO> detalles;


}
