package org.utn.facturacion.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.*;

@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
public class FacturaEstadoRequestDTO {

    @NotBlank(message = "El estado es obligatorio")
    @Pattern(regexp = "ANULADA", message = "Solo se permite cambiar el estado a ANULADA")
    private String estado;

    @Size(max = 255, message = "Las observaciones no pueden superar los 255 caracteres")
    private String observaciones;
}
