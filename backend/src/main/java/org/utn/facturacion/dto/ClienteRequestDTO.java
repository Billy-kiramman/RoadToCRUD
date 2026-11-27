package org.utn.facturacion.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.*;

@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
public class ClienteRequestDTO {

    @NotBlank(message = "La denominación es obligatoria")
    @Size(max = 120, message = "La denominación no puede superar los 120 caracteres")
    private String denominacion;

    @NotBlank(message = "El CUIT/CUIL/DNI es obligatorio")
    private String cuitCuil;

    @NotNull(message = "La condición IVA es obligatoria")
    private Long condicionIvaId;

    @NotBlank(message = "El email es obligatorio")
    @Email(message = "El email no es válido")
    private String email;

    @Size(max = 20, message = "El teléfono no puede superar los 20 caracteres")
    private String telefono;

    @Size(max = 20, message = "El celular no puede superar los 20 caracteres")
    private String celular;

    @NotBlank(message = "La calle es obligatoria")
    private String calle;

    @NotBlank(message = "El número de calle es obligatorio")
    @Size(max = 10, message = "El número de calle no puede superar los 10 caracteres")
    private String numeroCalle;
}