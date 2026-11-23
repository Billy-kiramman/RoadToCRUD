package org.utn.facturacion.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.utn.facturacion.arca.ArcaFacturacionService;
import org.utn.facturacion.config.ConsumidorFinalInitializer;
import org.utn.facturacion.dto.*;
import org.utn.facturacion.entity.Cliente;
import org.utn.facturacion.entity.ListaPrecioArticulo;
import org.utn.facturacion.exception.ResourceNotFoundException;
import org.utn.facturacion.repository.*;
import org.springframework.data.domain.Page;
import org.utn.facturacion.entity.Articulo;
import java.util.HashMap;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;

import java.util.Collection;
import java.util.Comparator;
import java.util.Date;
import java.util.List;

@RestController
@RequestMapping("/api/catalogos")
@RequiredArgsConstructor
public class CatalogoRestController {

    private final ClienteRepository clienteRepository;
    private final CondicionIVARepository condicionIVARepository;
    private final PuntoVentaRepository puntoVentaRepository;
    private final TipoMonedaRepository tipoMonedaRepository;
    private final ListaPrecioRepository listaPrecioRepository;
    private final ListaPrecioArticuloRepository listaPrecioArticuloRepository;
    private final RubroRepository rubroRepository;
    private final ArcaFacturacionService arca;
    private final ArticuloRepository articuloRepository;

    @GetMapping("/clientes/buscar")
    public PaginaDTO<ClienteOpcionDTO> buscarClientes(
            @RequestParam(defaultValue = "") String texto,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "8") int size) {

        var pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 50), Sort.by("denominacion"));
        return PaginaDTO.de(
                clienteRepository.findByDenominacionContainingIgnoreCase(texto.trim(), pageable),
                this::aOpcion);
    }

    @GetMapping("/clientes/consumidor-final")
    public ClienteOpcionDTO consumidorFinal() {
        return clienteRepository.findFirstByDenominacionIgnoreCase(ConsumidorFinalInitializer.DENOMINACION)
                .map(this::aOpcion)
                .orElseThrow(() -> new ResourceNotFoundException("No existe el cliente Consumidor Final"));
    }

    private ClienteOpcionDTO aOpcion(Cliente c) {
        return new ClienteOpcionDTO(
                c.getId(), c.getDenominacion(), c.getCuitCuil(),
                c.getListaPrecio() == null ? null : c.getListaPrecio().getId(),
                c.getCondicionIva() == null ? null : c.getCondicionIva().getId());
    }



    @GetMapping("/listas-precio")
    public List<ListaOpcionDTO> listasPrecio() {
        Date ahora = new Date();
        return listaPrecioRepository.findAll().stream()
                .filter(l -> l.getFechaBaja() == null || l.getFechaBaja().after(ahora))
                .map(l -> new ListaOpcionDTO(l.getId(), l.getDenominacion(), l.getTipo(),
                        l.getPorcentajeDescuento() == null ? 0.0 : l.getPorcentajeDescuento()))
                .sorted(Comparator.comparing(ListaOpcionDTO::id))
                .toList();
    }

    @GetMapping("/rubros")
    public List<OpcionDTO> rubros() {
        Date ahora = new Date();
        return rubroRepository.findAll().stream()
                .filter(r -> r.getFechaBaja() == null || r.getFechaBaja().after(ahora))
                .map(r -> new OpcionDTO(r.getId(), r.getDenominacion()))
                .sorted(Comparator.comparing(OpcionDTO::descripcion, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }


    @GetMapping("/articulos/buscar")
    public PaginaDTO<ArticuloOpcionDTO> buscarArticulos(
            @RequestParam(defaultValue = "0") Long listaPrecioId,
            @RequestParam(defaultValue = "0") Long rubroId,
            @RequestParam(defaultValue = "") String texto,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {

        var pageable = PageRequest.of(
                Math.max(page, 0),
                Math.min(Math.max(size, 1), 50),
                Sort.by("denominacion"));

        Page<Articulo> pagina = articuloRepository.buscar(rubroId, texto.trim(), pageable);

        // precios vigentes de ESTA página, en una sola consulta
        Map<Long, Double> precios = new HashMap<>();
        if (listaPrecioId != 0 && !pagina.isEmpty()) {
            List<Long> ids = pagina.getContent().stream().map(Articulo::getId).toList();
            listaPrecioArticuloRepository.buscarVigentes(listaPrecioId, ids)
                    .forEach(l -> precios.put(l.getArticulo().getId(), l.getPrecioVenta()));
        }

        return PaginaDTO.de(pagina, a -> new ArticuloOpcionDTO(
                a.getId(),
                a.getCodigo(),
                a.getDenominacion(),
                a.getRubro() == null ? "" : a.getRubro().getDenominacion(),
                precios.get(a.getId())));   // null = sin precio en esa lista
    }


    @GetMapping("/precios")
    public List<ArticuloOpcionDTO> precios(@RequestParam Long listaPrecioId,
                                           @RequestParam Collection<Long> articuloIds) {
        return listaPrecioArticuloRepository.buscarVigentes(listaPrecioId, articuloIds).stream()
                .map(this::aOpcionArticulo)
                .toList();
    }

    private ArticuloOpcionDTO aOpcionArticulo(ListaPrecioArticulo lpa) {
        var articulo = lpa.getArticulo();
        return new ArticuloOpcionDTO(
                articulo.getId(), articulo.getCodigo(), articulo.getDenominacion(),
                articulo.getRubro() == null ? "" : articulo.getRubro().getDenominacion(),
                lpa.getPrecioVenta());
    }



    @GetMapping("/tipos-comprobante")
    public OpcionesTipoDTO tiposComprobante(@RequestParam Long condicionIvaId) {
        var condicion = condicionIVARepository.findById(condicionIvaId)
                .orElseThrow(() -> new ResourceNotFoundException("Condición IVA " + condicionIvaId + " no encontrada"));
        int codigo = condicion.getCodigoAfip();

        var opciones = arca.opcionesPara(codigo).stream()
                .map(t -> new TipoComprobanteDTO(t.codigo(), t.letra(), t.descripcion()))
                .toList();
        return new OpcionesTipoDTO(opciones.size() > 1, arca.tipoPara(codigo).codigo(), opciones);
    }



    @GetMapping("/condiciones-iva")
    public List<OpcionDTO> condicionesIva() {
        return condicionIVARepository.findAll().stream()
                .map(c -> new OpcionDTO(c.getId(), c.getDenominacion()))
                .sorted(Comparator.comparing(OpcionDTO::descripcion, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    @GetMapping("/puntos-venta")
    public List<OpcionDTO> puntosVenta() {
        return puntoVentaRepository.findAll().stream()
                .map(p -> new OpcionDTO(p.getId(), String.format("%04d - %s", p.getNumero(), p.getDescripcion())))
                .sorted(Comparator.comparing(OpcionDTO::descripcion, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    @GetMapping("/tipos-moneda")
    public List<OpcionDTO> tiposMoneda() {
        return tipoMonedaRepository.findAll().stream()
                .map(t -> new OpcionDTO(t.getId(), t.getDenominacion() + " (" + t.getSimbolo() + ")"))
                .sorted(Comparator.comparing(OpcionDTO::descripcion, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }
}