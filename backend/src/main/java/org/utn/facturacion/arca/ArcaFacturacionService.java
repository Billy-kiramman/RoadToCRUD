package org.utn.facturacion.arca;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.utn.facturacion.entity.Cliente;
import org.utn.facturacion.entity.FacturaVenta;
import org.utn.facturacion.entity.FacturaVentaDetalle;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.function.ToDoubleFunction;

@Service
@RequiredArgsConstructor
public class ArcaFacturacionService {

    private static final ZoneId ZONA = ZoneId.of("America/Argentina/Buenos_Aires");

    private final ArcaProperties props;
    private final ArcaWsfeService wsfe;

    public record Documento(int tipo, long numero) {}

    public static Documento documentoDe(Cliente cliente) {
        String limpio = cliente.getCuitCuil() == null ? "" : cliente.getCuitCuil().replaceAll("\\D", "");
        if (limpio.length() == 11) return new Documento(80, Long.parseLong(limpio));
        if (limpio.length() >= 7 && limpio.length() <= 8) return new Documento(96, Long.parseLong(limpio));
        return new Documento(99, 0);
    }


    public int tipoFactura(FacturaVenta f) {
        if (props.esMonotributo()) return 11;
        int condicion = f.getCondicionIva().getCodigoAfip();
        return (condicion == 1 || condicion == 6 || condicion == 13 || condicion == 16) ? 1 : 6;
    }

    public static int tipoNotaCredito(int tipoFactura) {
        return switch (tipoFactura) {
            case 1 -> 3;
            case 6 -> 8;
            default -> 13;
        };
    }

    public ArcaResultado informar(FacturaVenta f) {
        return wsfe.solicitarCae(armar(f, tipoFactura(f), null, null));
    }

    public ArcaResultado emitirNotaCredito(FacturaVenta f) {
        Integer tipoOriginal = f.getTipoComprobante();
        if (tipoOriginal == null || f.getNumero() == null) {
            throw new IllegalStateException("La factura no tiene tipo ni número de comprobante registrados");
        }
        return wsfe.solicitarCae(armar(f, tipoNotaCredito(tipoOriginal), tipoOriginal, f.getNumero()));
    }

    private SolicitudCae armar(FacturaVenta f, int cbteTipo, Integer asocTipo, Long asocNro) {
        String moneda = f.getTipoMoneda().getCodigoAfip();
        if (!"PES".equalsIgnoreCase(moneda)) {
            throw new IllegalStateException("Por ahora solo se pueden informar comprobantes en pesos (código ARCA PES)");
        }

        Documento doc = documentoDe(f.getCliente());
        boolean esA = cbteTipo == 1 || cbteTipo == 3;
        if (esA && doc.tipo() != 80) {
            throw new IllegalStateException("Una factura A requiere que el cliente tenga CUIT (11 dígitos)");
        }

        BigDecimal neto = sumar(f, FacturaVentaDetalle::getImporteNeto);
        BigDecimal iva = sumar(f, FacturaVentaDetalle::getImporteIva);
        BigDecimal total = neto.add(iva);
        if (props.esMonotributo()) {   // la Factura C no discrimina IVA
            neto = total;
            iva = BigDecimal.ZERO;
        }

        return new SolicitudCae(
                f.getPuntoVenta().getNumero(), cbteTipo,
                doc.tipo(), doc.numero(), f.getCondicionIva().getCodigoAfip(),
                LocalDate.now(ZONA),
                total, neto, iva,
                "PES", BigDecimal.ONE.setScale(6),
                asocTipo, asocTipo == null ? null : f.getPuntoVenta().getNumero(), asocNro);
    }

    private BigDecimal sumar(FacturaVenta f, ToDoubleFunction<FacturaVentaDetalle> campo) {
        return f.getDetalles().stream()
                .map(d -> BigDecimal.valueOf(campo.applyAsDouble(d)).setScale(2, RoundingMode.HALF_UP))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }
}
