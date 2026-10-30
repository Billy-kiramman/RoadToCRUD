package org.utn.facturacion.dto;
import lombok.*;
import java.util.Date;
import com.fasterxml.jackson.annotation.JsonFormat;
@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
public class FacturaReporteDTO {
    private Long id;
    private Long numeroFactura;
    @JsonFormat(pattern = "yyyy-MM-dd HH:mm", timezone = "America/Argentina/Mendoza")
    private Date fechaEmision;
    private String clienteDenominacion;
    private String condicionIva;
    private String puntoVentaDescripcion;
    private double importeTotal;
    private long cantidadItems;
    private String estado;

    @Override
    public String toString() {
        return "FacturaReporteDTO{" +
                "id=" + id +
                ", numeroFactura=" + numeroFactura +
                ", fechaEmision=" + fechaEmision +
                ", clienteDenominacion='" + clienteDenominacion + '\'' +
                ", condicionIva='" + condicionIva + '\'' +
                ", puntoVentaDescripcion='" + puntoVentaDescripcion + '\'' +
                ", importeTotal=" + importeTotal +
                ", cantidadItems=" + cantidadItems +
                ", estado='" + estado + '\'' +
                '}';
    }
}



