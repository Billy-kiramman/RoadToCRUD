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
import java.util.ArrayList;
import java.util.List;
import java.util.function.ToDoubleFunction;

@Service
@RequiredArgsConstructor
public class ArcaFacturacionService {

    private static final ZoneId ZONA = ZoneId.of("America/Argentina/Buenos_Aires");

    private static final TipoComprobante FACTURA_A = new TipoComprobante(1, "A",
            "el receptor es Responsable Inscripto o Monotributista (requiere CUIT)");
    private static final TipoComprobante FACTURA_B = new TipoComprobante(6, "B",
            "el receptor es Consumidor Final, Exento o No categorizado");
    private static final TipoComprobante FACTURA_C = new TipoComprobante(11, "C",
            "no discrimina IVA (es la clase que emite un Monotributista)");

    private final ArcaProperties props;
    private final ArcaWsfeService wsfe;

    public record Documento(int tipo, long numero) {}

    public record TipoComprobante(int codigo, String letra, String descripcion) {}



    public static Documento documentoDe(Cliente cliente) {
        if (cliente == null) return new Documento(99, 0);
        String limpio = cliente.getCuitCuil() == null ? "" : cliente.getCuitCuil().replaceAll("\\D", "");
        if (limpio.length() == 11) return new Documento(80, Long.parseLong(limpio));
        if (limpio.length() >= 7 && limpio.length() <= 8) return new Documento(96, Long.parseLong(limpio));
        return new Documento(99, 0);
    }

    private static boolean receptorA(int c) { return c == 1 || c == 6 || c == 13 || c == 16; }

    private static boolean receptorB(int c) { return c == 4 || c == 5 || c == 7 || c == 10 || c == 15; }


    public TipoComprobante tipoPara(int condicionReceptor) {
        if (props.esMonotributo()) return FACTURA_C;
        if (receptorA(condicionReceptor)) return FACTURA_A;
        if (receptorB(condicionReceptor)) return FACTURA_B;
        throw new IllegalStateException("La condición IVA del receptor (código " + condicionReceptor
                + ") corresponde a operaciones de exportación y no admite Factura A ni B");
    }


    public List<TipoComprobante> opcionesPara(int condicionReceptor) {
        TipoComprobante sugerido = tipoPara(condicionReceptor);
        if (!props.isPermitirElegirTipo()) return List.of(sugerido);

        List<TipoComprobante> lista = new ArrayList<>();
        if (receptorA(condicionReceptor)) lista.add(FACTURA_A);
        if (receptorB(condicionReceptor)) lista.add(FACTURA_B);
        lista.add(FACTURA_C);
        return lista;
    }


    public Integer validarTipoElegido(Integer elegido, int condicionReceptor) {
        if (elegido == null || !props.isPermitirElegirTipo()) return null;
        boolean valido = opcionesPara(condicionReceptor).stream().anyMatch(t -> t.codigo() == elegido);
        if (!valido) {
            throw new IllegalStateException("El tipo de factura elegido no es válido para la condición IVA del cliente");
        }
        return elegido;
    }

    public int tipoFactura(FacturaVenta f) {
        int condicion = f.getCondicionIva().getCodigoAfip();
        Integer elegido = f.getTipoComprobante();
        if (elegido != null && props.isPermitirElegirTipo()) {
            validarTipoElegido(elegido, condicion);
            return elegido;
        }
        return tipoPara(condicion).codigo();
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

        BigDecimal neto = sumar(f, FacturaVentaDetalle::getImporteNeto);
        BigDecimal iva = sumar(f, FacturaVentaDetalle::getImporteIva);
        BigDecimal total = neto.add(iva);

        validarReceptor(f, total, cbteTipo);

        Documento doc = documentoDe(f.getCliente());


        boolean sinIva = cbteTipo == 11 || cbteTipo == 13;
        if (sinIva) {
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


    private void validarReceptor(FacturaVenta f, BigDecimal total, int cbteTipo) {
        Documento doc = documentoDe(f.getCliente());
        int condicion = f.getCondicionIva().getCodigoAfip();

        boolean esA = cbteTipo == 1 || cbteTipo == 3;
        if ((receptorA(condicion) || esA) && doc.tipo() != 80) {
            throw new IllegalStateException("Para este comprobante el cliente necesita un CUIT válido de 11 dígitos");
        }

        BigDecimal limite = BigDecimal.valueOf(props.getLimiteConsumidorFinal());
        if (doc.tipo() == 99 && total.compareTo(limite) >= 0) {
            throw new IllegalStateException("Desde $ " + limite.toBigInteger()
                    + " el consumidor final debe identificarse con DNI, CUIL o CUIT. "
                    + "Cargá un cliente con su documento en lugar de “Consumidor Final”");
        }
    }

    private BigDecimal sumar(FacturaVenta f, ToDoubleFunction<FacturaVentaDetalle> campo) {
        return f.getDetalles().stream()
                .map(d -> BigDecimal.valueOf(campo.applyAsDouble(d)).setScale(2, RoundingMode.HALF_UP))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }
}