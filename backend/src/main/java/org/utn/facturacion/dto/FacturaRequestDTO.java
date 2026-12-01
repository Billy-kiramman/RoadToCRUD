package org.utn.facturacion.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.util.List;

@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
public class FacturaRequestDTO {

    private Long clienteId;   // null = Consumidor Final

    @NotNull(message = "La condición IVA es obligatoria")
    private Long condicionIvaId;

    @NotNull(message = "El punto de venta es obligatorio")
    private Long puntoVentaId;

    @NotNull(message = "El tipo de moneda es obligatorio")
    private Long tipoMonedaId;

    private Integer tipoComprobante;   // solo con arca.permitir-elegir-tipo=true

    @Size(max = 255, message = "Las observaciones no pueden superar los 255 caracteres")
    private String observaciones;

    @NotEmpty(message = "Debe existir al menos un detalle")
    @Valid
    private List<FacturaDetalleRequestDTO> detalles;
}