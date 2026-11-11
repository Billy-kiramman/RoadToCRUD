package org.utn.facturacion.arca;

import java.math.BigDecimal;
import java.time.LocalDate;

public record SolicitudCae(
        int ptoVta, int cbteTipo,
        int docTipo, long docNro, int condicionIvaReceptor,
        LocalDate fecha,
        BigDecimal impTotal, BigDecimal impNeto, BigDecimal impIva,
        String monId, BigDecimal monCotiz,
        Integer asocTipo, Integer asocPtoVta, Long asocNro) {}
