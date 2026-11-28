package org.utn.facturacion.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.utn.facturacion.arca.ArcaFacturacionService;
import org.utn.facturacion.dto.*;
import org.utn.facturacion.entity.Cliente;
import org.utn.facturacion.entity.ListaPrecioArticulo;
import org.utn.facturacion.exception.ResourceNotFoundException;
import org.utn.facturacion.repository.*;

import java.util.Collection;
import java.util.Comparator;
import java.util.Date;
import java.util.List;

@RestController
@RequestMapping("/api/catalogos")
@RequiredArgsConstructor
public class CatalogoRestController {

    private static final int CODIGO_ARCA_CONSUMIDOR_FINAL = 5;

    private final ClienteRepository clienteRepository;
    private final CondicionIVARepository condicionIVARepository;
    private final PuntoVentaRepository puntoVentaRepository;
    private final TipoMonedaRepository tipoMonedaRepository;
    private final ListaPrecioRepository listaPrecioRepository;
    private final ListaPrecioArticuloRepository listaPrecioArticuloRepository;
    private final RubroRepository rubroRepository;
    private final ArcaFacturacionService arca;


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


    @GetMapping("/consumidor-final")
    public ConsumidorFinalDTO consumidorFinal() {
        Long condicionId = condicionIVARepository.findFirstByCodigoAfip(CODIGO_ARCA_CONSUMIDOR_FINAL)
                .map(c -> c.getId())
                .orElse(null);
        return new ConsumidorFinalDTO(condicionId);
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
    public PaginaDTO<ListaPrecioArticuloDTO> buscarArticulos(
            @RequestParam Long listaPrecioId,
            @RequestParam(defaultValue = "0") Long rubroId,
            @RequestParam(defaultValue = "") String texto,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {

        var pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 50),
                Sort.by("articulo.denominacion"));
        return PaginaDTO.de(
                listaPrecioArticuloRepository.buscar(listaPrecioId, rubroId, texto.trim(), pageable),
                this::aOpcionArticulo);
    }


    @GetMapping("/precios")
    public List<ListaPrecioArticuloDTO> precios(@RequestParam Long listaPrecioId,
                                                @RequestParam Collection<Long> articuloIds) {
        return listaPrecioArticuloRepository.buscarVigentes(listaPrecioId, articuloIds).stream()
                .map(this::aOpcionArticulo)
                .toList();
    }


    private ListaPrecioArticuloDTO aOpcionArticulo(ListaPrecioArticulo lpa) {
        var articulo = lpa.getArticulo();
        var lista = lpa.getListaPrecio();

        double descuento = lista.getPorcentajeDescuento() == null ? 0.0 : lista.getPorcentajeDescuento();
        double precio = lpa.getPrecioVenta();
        double precioFinal = Math.round(precio * (1 - descuento / 100.0) * 100.0) / 100.0;

        return new ListaPrecioArticuloDTO(
                lpa.getId(), lista.getId(), articulo.getId(),
                articulo.getCodigo(), articulo.getDenominacion(),
                articulo.getRubro() == null ? "" : articulo.getRubro().getDenominacion(),
                precio, descuento, precioFinal);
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