package org.utn.facturacion.arca;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Getter
@Setter
@Component
@ConfigurationProperties(prefix = "arca")
public class ArcaProperties {
    private long cuit;
    private String razonSocial;
    private String domicilio;
    private String condicionIva = "RESPONSABLE_INSCRIPTO";
    private String ingresosBrutos;
    private String inicioActividades;
    private String certificadoPath;
    private String clavePrivadaPath;
    private String wsaaUrl = "https://wsaahomo.afip.gov.ar/ws/services/LoginCms";
    private String wsfeUrl = "https://wswhomo.afip.gov.ar/wsfev1/service.asmx";
    private double limiteConsumidorFinal = 10_000_000;
    private boolean permitirElegirTipo = false;

    public boolean esMonotributo() {
        return "MONOTRIBUTO".equalsIgnoreCase(condicionIva);
    }
}