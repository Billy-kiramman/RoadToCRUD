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

    // null = Consumidor Final
    private Long clienteId;

    @NotNull(message = "La condición IVA es obligatoria")
    private Long condicionIvaId;

    @NotNull(message = "El punto de venta es obligatorio")
    private Long puntoVentaId;

    @NotNull(message = "El tipo de moneda es obligatorio")
    private Long tipoMonedaId;

    // Tipo de venta de TODA la factura (Minorista o Mayorista)
    @NotNull(message = "El tipo de venta (lista de precios) es obligatorio")
    private Long listaPrecioId;

    // Solo se usa si arca.permitir-elegir-tipo=true; si es null se calcula por la norma
    private Integer tipoComprobante;

    @Size(max = 255, message = "Las observaciones no pueden superar los 255 caracteres")
    private String observaciones;

    @NotEmpty(message = "Debe existir al menos un detalle")
    @Valid
    private List<FacturaDetalleRequestDTO> detalles;
}