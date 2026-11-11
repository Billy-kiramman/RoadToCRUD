package org.utn.facturacion.arca;

import java.time.LocalDate;

public record ArcaResultado(boolean aprobado, long numero, String cae, LocalDate vencimiento, String mensaje) {}