package org.utn.facturacion.dto;

import jakarta.validation.Valid;
import lombok.*;
import jakarta.validation.constraints.*;
import java.util.List;

@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
public class FacturaRequestDTO {

    @NotNull(message = "El cliente es obligatorio")
    private Long clienteId;

    @NotNull(message = "La condicion IVA es obligatoria")
    private Long condicionIvaId;

    @NotNull(message = "El punto de venta es obligatorio")
    private Long puntoVentaId;

    @NotNull(message = "El tipo de moneda es obligatirio")
    private Long tipoMonedaId;

    private Integer tipoComprobante;

    @Size(max = 255, message = "Las observaciones no pueden superar los 255 caracteres.")
    private String observaciones;

    @NotEmpty(message = "Debe existir al menos un detalle")
    @Valid
    private List<FacturaDetalleRequestDTO> detalles;


}
