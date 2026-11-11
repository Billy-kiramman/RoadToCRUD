// FacturaReporteDTO.java  (reemplaza al actual)
package org.utn.facturacion.dto;

import com.fasterxml.jackson.annotation.JsonFormat;
import lombok.*;

import java.util.Date;

@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
public class FacturaReporteDTO {
    private Long id;
    private Long numeroFactura;
    private int puntoVentaNumero;
    @JsonFormat(pattern = "yyyy-MM-dd HH:mm", timezone = "America/Argentina/Mendoza")
    private Date fechaEmision;
    private String clienteDenominacion;
    private String condicionIva;
    private String puntoVentaDescripcion;
    private double importeTotal;
    private long cantidadItems;
    private String estado;
    private String cae;
    @JsonFormat(pattern = "yyyy-MM-dd", timezone = "America/Argentina/Mendoza")
    private Date caeFechaVencimiento;
    private String motivoRechazo;


    public boolean isInformada() {
        return cae != null && !cae.isBlank();
    }
}