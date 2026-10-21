package org.utn.facturacion.service;

import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.utn.facturacion.dto.FacturaDetalleRequestDTO;
import org.utn.facturacion.dto.FacturaReporteDTO;
import org.utn.facturacion.dto.FacturaRequestDTO;
import org.utn.facturacion.entity.*;
import org.utn.facturacion.exception.ResourceNotFoundException;
import org.utn.facturacion.repository.*;

import java.util.Date;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class FacturaService {

    private static final double IVA = 0.21;
    private static final Long LISTA_PRECIO_ID = 1L;
    private static final Long USUARIO_SISTEMA_ID = 1L;
    private static final String ESTADO_EMITIDA = "EMITIDA";
    private static final String ESTADO_ANULADA = "ANULADA";

    private final EntityManager em;
    private final FacturaVentaRepository facturaVentaRepository;
    private final ClienteRepository clienteRepository;
    private final CondicionIVARepository condicionIVARepository;
    private final PuntoVentaRepository puntoVentaRepository;
    private final TipoMonedaRepository tipoMonedaRepository;
    private final ArticuloRepository articuloRepository;
    private final ListaPrecioArticuloRepository listaPrecioArticuloRepository;


    public List<FacturaReporteDTO> obtenerReporteFacturas() {
        String jpql = "SELECT new org.utn.facturacion.dto.FacturaReporteDTO(" +
                "f.id, " +
                "f.numero, " +
                "f.fechaEmision, " +
                "COALESCE(c.denominacion, 'Consumidor Final'), " +
                "ci.denominacion, " +
                "pv.descripcion, " +
                "f.importeTotal, " +
                "COUNT(d), " +
                "f.estado" +
                ") " +
                "FROM FacturaVenta f " +
                "LEFT JOIN f.cliente c " +
                "JOIN f.condicionIva ci " +
                "JOIN f.puntoVenta pv " +
                "JOIN f.detalles d " +
                "GROUP BY f.id, f.numero, f.fechaEmision, c.denominacion, " +
                "ci.denominacion, pv.descripcion, f.importeTotal, f.estado";
        return em.createQuery(jpql, FacturaReporteDTO.class).getResultList();
    }

    public List<FacturaReporteDTO> obtenerReporteFacturas(
            Date fechaDesde, Date fechaHasta, String estado, Double montoMinimo) {

        StringBuilder jpql = new StringBuilder(
                "SELECT new org.utn.facturacion.dto.FacturaReporteDTO(" +
                        "f.id, f.numero, f.fechaEmision, COALESCE(c.denominacion, 'Consumidor Final'), " +
                        "ci.denominacion, pv.descripcion, f.importeTotal, COUNT(d), f.estado) " +
                        "FROM FacturaVenta f " +
                        "LEFT JOIN f.cliente c " +
                        "JOIN f.condicionIva ci " +
                        "JOIN f.puntoVenta pv " +
                        "JOIN f.detalles d WHERE 1=1 "
        );

        Map<String, Object> params = new HashMap<>();

        if (fechaDesde != null) {
            jpql.append(" AND f.fechaEmision >= :fechaDesde");
            params.put("fechaDesde", fechaDesde);
        }
        if (fechaHasta != null) {
            jpql.append(" AND f.fechaEmision <= :fechaHasta");
            params.put("fechaHasta", new Date(fechaHasta.getTime() + 24 * 60 * 60 * 1000));
        }
        if (estado != null) {
            jpql.append(" AND f.estado = :estado");
            params.put("estado", estado);
        }
        if (montoMinimo != null) {
            jpql.append(" AND f.importeTotal >= :montoMinimo");
            params.put("montoMinimo", montoMinimo);
        }

        jpql.append(" GROUP BY f.id, f.numero, f.fechaEmision, c.denominacion, " +
                "ci.denominacion, pv.descripcion, f.importeTotal, f.estado");

        var query = em.createQuery(jpql.toString(), FacturaReporteDTO.class);
        params.forEach(query::setParameter);

        return query.getResultList();
    }


    @Transactional(readOnly = true)
    public FacturaRequestDTO obtenerFactura(Long id) {
        FacturaVenta factura = buscarFactura(id);

        FacturaRequestDTO dto = new FacturaRequestDTO();
        dto.setClienteId(factura.getCliente().getId());
        dto.setCondicionIvaId(factura.getCondicionIva().getId());
        dto.setPuntoVentaId(factura.getPuntoVenta().getId());
        dto.setTipoMonedaId(factura.getTipoMoneda().getId());
        dto.setObservaciones(factura.getObservaciones());
        dto.setDetalles(
                factura.getDetalles().stream()
                        .map(d -> new FacturaDetalleRequestDTO(
                                d.getArticulo().getId(),
                                (int) d.getCantidad()))
                        .toList()
        );
        return dto;
    }


    @Transactional
    public FacturaReporteDTO crearFactura(FacturaRequestDTO dto) {
        FacturaVenta factura = new FacturaVenta();
        aplicarCabecera(factura, dto);

        factura.setFechaEmision(new Date());
        factura.setEstado(ESTADO_EMITIDA);
        factura.setNumero(facturaVentaRepository.obtenerUltimoNumero(dto.getPuntoVentaId()) + 1);

        Usuario usuario = obtenerUsuarioSistema();
        factura.setUsuarioCarga(usuario);
        factura.setUsuarioModificacion(usuario);

        double neto = armarDetalles(factura, dto.getDetalles());
        double total = neto * (1 + IVA);

        factura.setImporteTotal(total);
        factura.setImporteCobrado(0.0);
        factura.setImporteSaldo(total);

        facturaVentaRepository.save(factura);
        return toReporte(factura);
    }

    @Transactional
    public FacturaReporteDTO actualizarFactura(Long id, FacturaRequestDTO dto) {
        FacturaVenta factura = buscarFactura(id);

        if (ESTADO_ANULADA.equals(factura.getEstado())) {
            throw new IllegalStateException("No se puede modificar una factura anulada");
        }

        aplicarCabecera(factura, dto);


        factura.getDetalles().clear();
        double neto = armarDetalles(factura, dto.getDetalles());
        double total = neto * (1 + IVA);

        factura.setImporteTotal(total);
        factura.setImporteSaldo(total - factura.getImporteCobrado());

        factura.setFechaModificacion(new Date());
        factura.setUsuarioModificacion(obtenerUsuarioSistema());

        facturaVentaRepository.save(factura);
        return toReporte(factura);
    }


    @Transactional
    public void eliminarFactura(Long id) {
        FacturaVenta factura = buscarFactura(id);

        if (ESTADO_ANULADA.equals(factura.getEstado())) {
            throw new IllegalStateException("La factura ya está anulada");
        }

        factura.setEstado(ESTADO_ANULADA);
        factura.setFechaAnulacion(new Date());
        factura.setFechaModificacion(new Date());
        factura.setUsuarioModificacion(obtenerUsuarioSistema());

        facturaVentaRepository.save(factura);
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


    private void aplicarCabecera(FacturaVenta factura, FacturaRequestDTO dto) {
        PuntoVenta pv = puntoVentaRepository.findById(dto.getPuntoVentaId())
                .orElseThrow(() -> new ResourceNotFoundException("Punto de venta " + dto.getPuntoVentaId() + " no encontrado"));

        CondicionIVA ci = condicionIVARepository.findById(dto.getCondicionIvaId())
                .orElseThrow(() -> new ResourceNotFoundException("Condicion IVA " + dto.getCondicionIvaId() + " no encontrada"));

        TipoMoneda tm = tipoMonedaRepository.findById(dto.getTipoMonedaId())
                .orElseThrow(() -> new ResourceNotFoundException("Tipo de moneda " + dto.getTipoMonedaId() + " no encontrado"));

        Cliente cliente = clienteRepository.findById(dto.getClienteId())
                .orElseThrow(() -> new ResourceNotFoundException("Cliente " + dto.getClienteId() + " no encontrado"));

        factura.setPuntoVenta(pv);
        factura.setCondicionIva(ci);
        factura.setTipoMoneda(tm);
        factura.setCliente(cliente);
        factura.setObservaciones(dto.getObservaciones());
    }


    private double armarDetalles(FacturaVenta factura, List<FacturaDetalleRequestDTO> detallesDTO) {
        double netoTotal = 0.0;

        for (FacturaDetalleRequestDTO detalleDTO : detallesDTO) {
            Articulo art = articuloRepository.findById(detalleDTO.getArticuloId())
                    .orElseThrow(() -> new ResourceNotFoundException("Articulo " + detalleDTO.getArticuloId() + " no encontrado"));

            ListaPrecioArticulo lpa = listaPrecioArticuloRepository
                    .findByArticuloIdAndListaPrecioId(art.getId(), LISTA_PRECIO_ID)
                    .orElseThrow(() -> new ResourceNotFoundException("No existe precio para el articulo " + art.getId()));

            double precio = lpa.getPrecioVenta();
            double neto = precio * detalleDTO.getCantidad();
            double iva = neto * IVA;

            FacturaVentaDetalle detalle = new FacturaVentaDetalle();
            detalle.setArticulo(art);
            detalle.setListaPrecioArticulo(lpa);
            detalle.setCantidad(detalleDTO.getCantidad());
            detalle.setPrecioUnitario(precio);
            detalle.setImporteNeto(neto);
            detalle.setImporteIva(iva);
            detalle.setImporteSubtotal(neto + iva);

            factura.addDetalle(detalle);
            netoTotal += neto;
        }
        return netoTotal;
    }

    private FacturaReporteDTO toReporte(FacturaVenta factura) {
        return new FacturaReporteDTO(
                factura.getId(),
                factura.getNumero(),
                factura.getFechaEmision(),
                factura.getCliente().getDenominacion(),
                factura.getCondicionIva().getDenominacion(),
                factura.getPuntoVenta().getDescripcion(),
                factura.getImporteTotal(),
                factura.getDetalles().size(),
                factura.getEstado()
        );
    }
}