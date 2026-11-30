package org.utn.facturacion.service;

import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.utn.facturacion.arca.ArcaFacturacionService;
import org.utn.facturacion.arca.ArcaRechazoException;
import org.utn.facturacion.arca.ArcaResultado;
import org.utn.facturacion.dto.*;
import org.utn.facturacion.entity.*;
import org.utn.facturacion.exception.ResourceNotFoundException;
import org.utn.facturacion.repository.*;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Date;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class FacturaService {

    private static final double IVA = 0.21;
    private static final int FACTURA_C = 11;   // la Factura C no discrimina IVA
    private static final Long USUARIO_SISTEMA_ID = 1L;
    private static final String CONSUMIDOR_FINAL = "Consumidor Final";
    private static final String ESTADO_BORRADOR = "BORRADOR";
    private static final String ESTADO_EMITIDA = "EMITIDA";
    private static final String ESTADO_ANULADA = "ANULADA";
    private static final ZoneId ZONA = ZoneId.of("America/Argentina/Buenos_Aires");

    private static final String SELECT_REPORTE =
            "SELECT new org.utn.facturacion.dto.FacturaReporteDTO(" +
                    "f.id, f.numero, pv.numero, f.fechaEmision, COALESCE(c.denominacion, 'Consumidor Final'), " +
                    "ci.denominacion, pv.descripcion, f.importeTotal, COUNT(d), f.estado, " +
                    "f.cae, f.caeFechaVencimiento, f.motivoRechazo) " +
                    "FROM FacturaVenta f " +
                    "LEFT JOIN f.cliente c " +
                    "JOIN f.condicionIva ci " +
                    "JOIN f.puntoVenta pv " +
                    "JOIN f.detalles d";

    private static final String GROUP_ORDER =
            " GROUP BY f.id, f.numero, pv.numero, f.fechaEmision, c.denominacion, ci.denominacion, " +
                    "pv.descripcion, f.importeTotal, f.estado, f.cae, f.caeFechaVencimiento, f.motivoRechazo " +
                    "ORDER BY f.fechaEmision DESC, f.id DESC";

    private static final String COUNT = "SELECT COUNT(f) FROM FacturaVenta f LEFT JOIN f.cliente c";

    private final EntityManager em;
    private final FacturaVentaRepository facturaVentaRepository;
    private final ClienteRepository clienteRepository;
    private final CondicionIVARepository condicionIVARepository;
    private final PuntoVentaRepository puntoVentaRepository;
    private final TipoMonedaRepository tipoMonedaRepository;
    private final ListaPrecioArticuloRepository listaPrecioArticuloRepository;
    private final ArcaFacturacionService arca;

    // ===================== CONSULTAS =====================

    private record Where(String clausula, Map<String, Object> params) {}

    private Where armarWhere(FacturaFiltroDTO fl) {
        StringBuilder w = new StringBuilder(" WHERE 1=1");
        Map<String, Object> p = new HashMap<>();

        if (fl.numero() != null) {
            w.append(" AND f.numero = :numero");
            p.put("numero", fl.numero());
        }
        if (fl.fechaDesde() != null) {
            w.append(" AND f.fechaEmision >= :fechaDesde");
            p.put("fechaDesde", fl.fechaDesde());
        }
        if (fl.fechaHasta() != null) {
            w.append(" AND f.fechaEmision < :fechaHasta");   // hasta el final del día elegido
            p.put("fechaHasta", new Date(fl.fechaHasta().getTime() + 24L * 60 * 60 * 1000));
        }
        if (fl.clienteId() != null) {
            w.append(" AND c.id = :clienteId");
            p.put("clienteId", fl.clienteId());
        }
        if (fl.informada() != null) {
            w.append(fl.informada() ? " AND f.cae IS NOT NULL" : " AND f.cae IS NULL");
        }
        if (fl.estado() != null && !fl.estado().isBlank()) {
            w.append(" AND f.estado = :estado");
            p.put("estado", fl.estado().trim().toUpperCase());
        }
        return new Where(w.toString(), p);
    }

    @Transactional(readOnly = true)
    public PaginaDTO<FacturaReporteDTO> buscarFacturas(FacturaFiltroDTO filtro, int pagina, int tamanio) {
        int size = Math.min(Math.max(tamanio, 1), 50);
        int page = Math.max(pagina, 0);
        Where w = armarWhere(filtro);

        var consulta = em.createQuery(SELECT_REPORTE + w.clausula() + GROUP_ORDER, FacturaReporteDTO.class);
        w.params().forEach(consulta::setParameter);
        consulta.setFirstResult(page * size);
        consulta.setMaxResults(size);

        var cantidad = em.createQuery(COUNT + w.clausula(), Long.class);
        w.params().forEach(cantidad::setParameter);
        long total = cantidad.getSingleResult();

        return new PaginaDTO<>(consulta.getResultList(), page, size, total,
                (int) Math.ceil(total / (double) size));
    }

    /** Datos para editar un borrador. La lista de la factura se deduce de sus renglones (detalle → ListaPrecioArticulo → ListaPrecio). */
    @Transactional(readOnly = true)
    public FacturaEdicionDTO obtenerFactura(Long id) {
        FacturaVenta f = buscarFactura(id);
        Cliente c = f.getCliente();   // null = Consumidor Final

        Long listaPrecioId = f.getDetalles().isEmpty() ? null
                : f.getDetalles().get(0).getListaPrecioArticulo().getListaPrecio().getId();

        return new FacturaEdicionDTO(
                f.getId(), f.getNumero(), f.getPuntoVenta().getNumero(), f.getEstado(), esInformada(f),
                c == null ? null : c.getId(),
                c == null ? CONSUMIDOR_FINAL : c.getDenominacion(),
                f.getCondicionIva().getId(), f.getPuntoVenta().getId(), f.getTipoMoneda().getId(),
                listaPrecioId,
                f.getTipoComprobante(),
                f.getObservaciones(),
                f.getDetalles().stream()
                        .map(d -> {
                            ListaPrecioArticulo lpa = d.getListaPrecioArticulo();
                            Articulo art = lpa.getArticulo();
                            return new FacturaEdicionDTO.ItemDTO(
                                    lpa.getId(), art.getId(), art.getCodigo(), art.getDenominacion(),
                                    d.getPrecioUnitario(), d.getCantidad());
                        })
                        .toList());
    }

    // ===================== ESCRITURA =====================

    /** Alta: queda como BORRADOR, sin número ni CAE. */
    @Transactional
    public FacturaReporteDTO crearFactura(FacturaRequestDTO dto) {
        FacturaVenta factura = new FacturaVenta();
        aplicarCabecera(factura, dto);

        factura.setFechaEmision(new Date());
        factura.setEstado(ESTADO_BORRADOR);

        Usuario usuario = obtenerUsuarioSistema();
        factura.setUsuarioCarga(usuario);
        factura.setUsuarioModificacion(usuario);

        armarDetalles(factura, dto);
        double total = calcularTotal(factura);
        factura.setImporteTotal(total);
        factura.setImporteCobrado(0.0);
        factura.setImporteSaldo(total);

        return toReporte(facturaVentaRepository.save(factura));
    }

    /** Solo se edita un borrador: una vez informada a ARCA queda bloqueada. */
    @Transactional
    public FacturaReporteDTO actualizarFactura(Long id, FacturaRequestDTO dto) {
        FacturaVenta factura = buscarFactura(id);

        if (esInformada(factura)) {
            throw new IllegalStateException("La factura ya fue informada a ARCA y no se puede modificar");
        }
        if (ESTADO_ANULADA.equals(factura.getEstado())) {
            throw new IllegalStateException("No se puede modificar una factura anulada");
        }

        aplicarCabecera(factura, dto);
        factura.getDetalles().clear();
        armarDetalles(factura, dto);
        double total = calcularTotal(factura);

        factura.setImporteTotal(total);
        factura.setImporteSaldo(redondear(total - factura.getImporteCobrado()));
        factura.setMotivoRechazo(null);   // se corrigió: se limpia el rechazo anterior
        factura.setFechaModificacion(new Date());
        factura.setUsuarioModificacion(obtenerUsuarioSistema());

        return toReporte(facturaVentaRepository.save(factura));
    }

    /**
     * Informa la factura a ARCA. Si aprueba, ARCA asigna número y CAE.
     * Si rechaza, se guarda el motivo (noRollbackFor) y se avisa con 422.
     */
    @Transactional(noRollbackFor = ArcaRechazoException.class)
    public FacturaReporteDTO informarFactura(Long id) {
        FacturaVenta f = buscarFactura(id);

        if (esInformada(f)) {
            throw new IllegalStateException("La factura ya fue informada a ARCA (CAE " + f.getCae() + ")");
        }
        if (ESTADO_ANULADA.equals(f.getEstado())) {
            throw new IllegalStateException("No se puede informar una factura anulada");
        }

        int tipo = arca.tipoFactura(f);
        ArcaResultado r = arca.informar(f);

        f.setFechaModificacion(new Date());
        f.setUsuarioModificacion(obtenerUsuarioSistema());

        if (!r.aprobado()) {
            f.setResultadoAfip("R");
            f.setMotivoRechazo(recortar(r.mensaje(), 255));
            facturaVentaRepository.save(f);
            throw new ArcaRechazoException("ARCA rechazó el comprobante: " + r.mensaje());
        }

        f.setTipoComprobante(tipo);
        f.setNumero(r.numero());
        f.setCae(r.cae());
        f.setCaeFechaVencimiento(aDate(r.vencimiento()));
        f.setResultadoAfip("A");
        f.setMotivoRechazo(null);
        f.setEstado(ESTADO_EMITIDA);
        f.setFechaEmision(new Date());

        return toReporte(facturaVentaRepository.save(f));
    }

    /** Anulación = Nota de Crédito en ARCA. Solo para facturas informadas. */
    @Transactional
    public FacturaReporteDTO cambiarEstado(Long id, FacturaEstadoRequestDTO dto) {
        FacturaVenta f = buscarFactura(id);

        if (ESTADO_ANULADA.equals(f.getEstado())) {
            throw new IllegalStateException("La factura ya está anulada");
        }
        if (!esInformada(f)) {
            throw new IllegalStateException("La factura no tiene número (no fue informada a ARCA): no se anula, se elimina");
        }
        if (f.getImporteCobrado() > 0) {
            throw new IllegalStateException("No se puede anular una factura con cobros registrados");
        }

        ArcaResultado nc = arca.emitirNotaCredito(f);
        if (!nc.aprobado()) {
            throw new ArcaRechazoException("ARCA rechazó la Nota de Crédito: " + nc.mensaje());
        }

        Date ahora = new Date();
        f.setNcNumero(nc.numero());
        f.setNcCae(nc.cae());
        f.setNcCaeFechaVencimiento(aDate(nc.vencimiento()));
        f.setEstado(ESTADO_ANULADA);
        f.setFechaAnulacion(ahora);
        f.setFechaModificacion(ahora);
        f.setUsuarioModificacion(obtenerUsuarioSistema());

        if (dto.getObservaciones() != null && !dto.getObservaciones().isBlank()) {
            f.setObservaciones(dto.getObservaciones().trim());
        }
        return toReporte(facturaVentaRepository.save(f));
    }

    /** Eliminación física: solo si NO fue informada a ARCA (sin número ni CAE). */
    @Transactional
    public void eliminarFactura(Long id) {
        FacturaVenta f = buscarFactura(id);

        if (esInformada(f)) {
            throw new IllegalStateException("La factura ya fue informada a ARCA: no se puede eliminar, solo anular");
        }
        facturaVentaRepository.delete(f);   // los detalles se borran por cascade
    }

    // ===================== PRIVADOS =====================

    private boolean esInformada(FacturaVenta f) {
        return f.getCae() != null && !f.getCae().isBlank();
    }

    private FacturaVenta buscarFactura(Long id) {
        return facturaVentaRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Factura " + id + " no encontrada"));
    }

    private Usuario obtenerUsuarioSistema() {
        Usuario usuario = em.find(Usuario.class, USUARIO_SISTEMA_ID);
        if (usuario == null) {
            throw new ResourceNotFoundException("Usuario del sistema " + USUARIO_SISTEMA_ID + " no encontrado");
        }
        return usuario;
    }

    /** Condiciones IVA del receptor que exigen CUIT (Responsable Inscripto, Monotributo, etc.). */
    private static boolean exigeCuit(int codigoAfip) {
        return codigoAfip == 1 || codigoAfip == 6 || codigoAfip == 13 || codigoAfip == 16;
    }

    private void aplicarCabecera(FacturaVenta factura, FacturaRequestDTO dto) {
        PuntoVenta pv = puntoVentaRepository.findById(dto.getPuntoVentaId())
                .orElseThrow(() -> new ResourceNotFoundException("Punto de venta " + dto.getPuntoVentaId() + " no encontrado"));
        CondicionIVA ci = condicionIVARepository.findById(dto.getCondicionIvaId())
                .orElseThrow(() -> new ResourceNotFoundException("Condición IVA " + dto.getCondicionIvaId() + " no encontrada"));
        TipoMoneda tm = tipoMonedaRepository.findById(dto.getTipoMonedaId())
                .orElseThrow(() -> new ResourceNotFoundException("Tipo de moneda " + dto.getTipoMonedaId() + " no encontrado"));

        // Sin clienteId = Consumidor Final (el cliente de la factura queda en null)
        Cliente cliente = null;
        if (dto.getClienteId() != null) {
            cliente = clienteRepository.findById(dto.getClienteId())
                    .orElseThrow(() -> new ResourceNotFoundException("Cliente " + dto.getClienteId() + " no encontrado"));
        }

        if (cliente == null && exigeCuit(ci.getCodigoAfip())) {
            throw new IllegalStateException("Con la condición IVA “" + ci.getDenominacion()
                    + "” tenés que elegir un cliente con CUIT; no puede ser Consumidor Final sin identificar");
        }

        factura.setPuntoVenta(pv);
        factura.setCondicionIva(ci);
        factura.setTipoMoneda(tm);
        factura.setCliente(cliente);
        factura.setObservaciones(dto.getObservaciones());
        factura.setTipoComprobante(arca.validarTipoElegido(dto.getTipoComprobante(), ci.getCodigoAfip()));
    }

    /**
     * Cada renglón apunta a un ListaPrecioArticulo (artículo + lista + precio NETO). Todos deben ser de la
     * lista elegida para la factura. El tratamiento del IVA lo define el TIPO DE COMPROBANTE (que sale de la
     * condición del emisor y del receptor), nunca el carácter mayorista o minorista de la venta:
     *   - Factura A y B: el IVA (21 %) se suma al neto (A lo discrimina; B lo informa como IVA contenido).
     *   - Factura C: no hay IVA; el precio final es el precio de la lista.
     */
    private void armarDetalles(FacturaVenta factura, FacturaRequestDTO dto) {
        int tipo = arca.tipoFactura(factura);        // usa la condición IVA y el tipo elegido ya cargados
        boolean conIva = tipo != FACTURA_C;

        for (FacturaDetalleRequestDTO detalleDTO : dto.getDetalles()) {
            ListaPrecioArticulo lpa = listaPrecioArticuloRepository
                    .buscarVigentePorId(detalleDTO.getListaPrecioArticuloId())
                    .orElseThrow(() -> new ResourceNotFoundException(
                            "El precio de lista " + detalleDTO.getListaPrecioArticuloId()
                                    + " no existe o fue dado de baja"));

            if (lpa.getListaPrecio().getId() != dto.getListaPrecioId().longValue()) {
                throw new IllegalStateException("El artículo " + lpa.getArticulo().getCodigo()
                        + " pertenece a otra lista de precios: una factura se emite con una sola lista");
            }

            double precio = lpa.getPrecioVenta();                      // precio neto de la lista
            double neto = redondear(precio * detalleDTO.getCantidad());
            double iva = conIva ? redondear(neto * IVA) : 0.0;

            FacturaVentaDetalle detalle = new FacturaVentaDetalle();
            detalle.setListaPrecioArticulo(lpa);
            detalle.setDescripcion(lpa.getArticulo().getDenominacion());
            detalle.setCantidad(detalleDTO.getCantidad());
            detalle.setPrecioUnitario(precio);                         // precio congelado
            detalle.setPorcentajeBonificacion(0.0);
            detalle.setImporteNeto(neto);
            detalle.setImporteIva(iva);
            detalle.setImporteSubtotal(redondear(neto + iva));

            factura.addDetalle(detalle);
        }
    }

    private double calcularTotal(FacturaVenta factura) {
        return redondear(factura.getDetalles().stream()
                .mapToDouble(FacturaVentaDetalle::getImporteSubtotal)
                .sum());
    }

    private double redondear(double valor) {
        return Math.round(valor * 100.0) / 100.0;
    }

    private Date aDate(LocalDate fecha) {
        return Date.from(fecha.atStartOfDay(ZONA).toInstant());
    }

    private String recortar(String texto, int max) {
        return texto.length() <= max ? texto : texto.substring(0, max);
    }

    private FacturaReporteDTO toReporte(FacturaVenta f) {
        return new FacturaReporteDTO(
                f.getId(), f.getNumero(), f.getPuntoVenta().getNumero(), f.getFechaEmision(),
                f.getCliente() == null ? CONSUMIDOR_FINAL : f.getCliente().getDenominacion(),
                f.getCondicionIva().getDenominacion(),
                f.getPuntoVenta().getDescripcion(), f.getImporteTotal(), f.getDetalles().size(),
                f.getEstado(), f.getCae(), f.getCaeFechaVencimiento(), f.getMotivoRechazo());
    }
}