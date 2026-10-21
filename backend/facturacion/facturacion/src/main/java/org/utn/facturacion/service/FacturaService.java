package org.utn.facturacion.service;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.beans.factory.annotation.Autowire;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.utn.facturacion.dto.FacturaReporteDTO;
import org.utn.facturacion.dto.FacturaRequestDTO;
import org.utn.facturacion.dto.FacturaDetalleRequestDTO;
import org.utn.facturacion.entity.*;
import org.utn.facturacion.exception.ResourceNotFoundException;
import org.utn.facturacion.repository.*;

import java.util.Date;
import java.util.List;
import java.util.HashMap;
import java.util.Map;

@Service
public class FacturaService {
    @PersistenceContext
    private EntityManager em;
    public List<FacturaReporteDTO> obtenerReporteFacturas(){
        String jpql = "Select new org.utn.facturacion.dto.FacturaReporteDTO(" +
                "f.id," +
                "f.numero, " +
                "f.fechaEmision, " +
                "COALESCE(c.denominacion, 'Consumidor Final'), " +
                "ci.denominacion, " +
                "pv.descripcion, " +
                "f.importeTotal, " +
                "COUNT(d), " +
                "f.estado" +
                ")" +
                "From FacturaVenta f " +
                "left join f.cliente c " +
                "join f.condicionIva ci " +
                "join f.puntoVenta pv " +
                "join f.detalles d " +
                "group by f.id, f.numero, f.fechaEmision, c.denominacion, " +
                "ci.denominacion, pv.descripcion, f.importeTotal, f.estado";
        return em.createQuery(jpql, FacturaReporteDTO.class).getResultList();

    }
    public List<FacturaReporteDTO> obtenerReporteFacturas(
            Date fechaDesde, Date fechaHasta, String estado, Double montoMinimo) {

        StringBuilder jpql = new StringBuilder(
                "SELECT new org.utn.facturacion.dto.FacturaReporteDTO(" +
                        "f.id, f.numero, f.fechaEmision, COALESCE(c.denominacion, 'Consumidor Final'), " +
                        "ci.denominacion, pv.descripcion, f.importeTotal, COUNT(d), f.estado )" +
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
    @Autowired
    private FacturaVentaRepository facturaVentaRepository;
    @Autowired
    private ClienteRepository clienteRepository;
    @Autowired
    private CondicionIVARepository condicionIVARepository;
    @Autowired
    private PuntoVentaRepository puntoVentaRepository;
    @Autowired
    private TipoMonedaRepository tipoMonedaRepository;
    @Autowired
    private ArticuloRepository articuloRepository;
    @Autowired
    private ListaPrecioArticuloRepository listaPrecioArticuloRepository;

    @Transactional
    public FacturaReporteDTO crearFactura(FacturaRequestDTO dto){
        PuntoVenta pv = puntoVentaRepository.findById(dto.getPuntoVentaId())
                .orElseThrow(() -> new ResourceNotFoundException("Punto de venta "+ dto.getPuntoVentaId() + " no encontrado"));

        CondicionIVA ci = condicionIVARepository.findById(dto.getCondicionIvaId())
                .orElseThrow(() -> new ResourceNotFoundException("Condicion IVA "+ dto.getCondicionIvaId() + " no encontrado"));

        TipoMoneda tm = tipoMonedaRepository.findById(dto.getTipoMonedaId())
                .orElseThrow(() -> new ResourceNotFoundException("Tipo de moneda " + dto.getTipoMonedaId() + " no encontrado"));

        Cliente cliente = null;
        if (dto.getClienteId() != null){
            cliente = clienteRepository.findById(dto.getClienteId())
                    .orElseThrow(() -> new ResourceNotFoundException("Cliente "+ dto.getClienteId() + " no encontrado"));
        }

        FacturaVenta factura = new FacturaVenta();
        factura.setFechaEmision(new Date());
        factura.setEstado("EMITIDA");
        factura.setCliente(cliente);
        factura.setCondicionIva(ci);
        factura.setPuntoVenta(pv);
        factura.setTipoMoneda(tm);
        factura.setObservaciones(dto.getObservaciones());

        Usuario usuarioSistema = em.find(Usuario.class, 1L); // asegurate que exista en la tabla usuario
        factura.setUsuarioCarga(usuarioSistema);
        factura.setUsuarioModificacion(usuarioSistema);

        double neto = 0.0;

        for (FacturaDetalleRequestDTO detalleDTO : dto.getDetalles()){
            Articulo art = articuloRepository.findById(detalleDTO.getArticuloId())
                    .orElseThrow(() -> new ResourceNotFoundException("Articulo "+ detalleDTO.getArticuloId() + " no encontrado"));
            ListaPrecioArticulo lpa = listaPrecioArticuloRepository.findByArticuloIdAndListaPrecioId(art.getId(), 1L)
                    .orElseThrow(() -> new ResourceNotFoundException("No existe precio para artículo " + art.getId()));

            double precio = lpa.getPrecioVenta();
            double subtotal = precio * detalleDTO.getCantidad();
            neto += subtotal;

            FacturaVentaDetalle detalle = new FacturaVentaDetalle();
            detalle.setArticulo(art);
            detalle.setListaPrecioArticulo(lpa);
            detalle.setCantidad(detalleDTO.getCantidad());
            detalle.setPrecioUnitario(precio);
            detalle.setImporteSubtotal(subtotal);

            factura.addDetalle(detalle);
        }
        double iva = neto * 0.21;
        double total = neto + iva;

        factura.setImporteTotal(total);
        factura.setImporteCobrado(0.0);
        factura.setImporteSaldo(total);

        facturaVentaRepository.save(factura);

        return new FacturaReporteDTO(
                factura.getId(),
                factura.getNumero(),
                factura.getFechaEmision(),
                cliente != null ? cliente.getDenominacion() : "Consumidor final",
                ci.getDenominacion(),
                pv.getDescripcion(),
                factura.getImporteTotal(),
                factura.getDetalles().size(),
                factura.getEstado()
        );
    }

    @Transactional
    public FacturaReporteDTO actualizarFactura(Long id, FacturaRequestDTO dto){
        FacturaVenta factura = facturaVentaRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Factura "+ id +" no encontrada"));
        if ("ANULADA".equals(factura.getEstado())){
            throw new IllegalStateException("No se puede modificar una factura anulada");

        }

        if(dto.getObservaciones() != null){
            factura.setObservaciones(dto.getObservaciones());
        }

        factura.getDetalles().clear();

        double neto = 0.0;

        for(FacturaDetalleRequestDTO detalleDTO : dto.getDetalles()){
            Articulo art = articuloRepository.findById(detalleDTO.getArticuloId())
                    .orElseThrow(() -> new ResourceNotFoundException("Artículo " + detalleDTO.getArticuloId() + " no encontrado"));

            ListaPrecioArticulo lpa = listaPrecioArticuloRepository.findByArticuloIdAndListaPrecioId(art.getId(), 1L)
                    .orElseThrow(() -> new ResourceNotFoundException("No existe precio para artículo " + art.getId()));

            double precio = lpa.getPrecioVenta();
            double subtotal = precio * detalleDTO.getCantidad();
            neto += subtotal;

            FacturaVentaDetalle detalle = new FacturaVentaDetalle();
            detalle.setArticulo(art);
            detalle.setListaPrecioArticulo(lpa);
            detalle.setCantidad(detalleDTO.getCantidad());
            detalle.setPrecioUnitario(precio);
            detalle.setImporteSubtotal(subtotal);

            factura.addDetalle(detalle);
        }
        double iva = neto * 0.21;
        double total = neto + iva;
        factura.setImporteTotal(total);
        factura.setImporteSaldo(total);

        factura.setFechaModificacion(new Date());
        Usuario usuarioSistema = em.find(Usuario.class, 1L); // usuario “sistema” o el logueado
        factura.setUsuarioModificacion(usuarioSistema);

        facturaVentaRepository.save(factura);

        return new FacturaReporteDTO(
                factura.getId(),
                factura.getNumero(),
                factura.getFechaEmision(),
                factura.getCliente() != null ? factura.getCliente().getDenominacion() : "Consumidor Final",
                factura.getCondicionIva().getDenominacion(),
                factura.getPuntoVenta().getDescripcion(),
                factura.getImporteTotal(),
                factura.getDetalles().size(),
                factura.getEstado()
        );
    }

    @Transactional
    public void eliminarFactura(Long id){
        FacturaVenta factura = facturaVentaRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Factura "+ id + " no encontrada"));
        facturaVentaRepository.delete(factura);
    }

    @Transactional
    public void anularFactura(Long id){
        FacturaVenta factura = facturaVentaRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Factura " + id + " no encontrada"));

        factura.setEstado("ANULADA");
        factura.setFechaAnulacion(new Date());

        facturaVentaRepository.save(factura);
    }

}












