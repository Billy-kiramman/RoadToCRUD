package org.utn.facturacion.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.utn.facturacion.dto.ArticuloOpcionDTO;
import org.utn.facturacion.dto.ClienteOpcionDTO;
import org.utn.facturacion.dto.OpcionDTO;
import org.utn.facturacion.dto.PaginaDTO;
import org.utn.facturacion.repository.*;

import java.util.Comparator;
import java.util.List;

@RestController
@RequestMapping("/api/catalogos")
@RequiredArgsConstructor
public class CatalogoRestController {

    private static final Long LISTA_PRECIO_ID = 1L; // la misma que usa FacturaService

    private final ClienteRepository clienteRepository;
    private final CondicionIVARepository condicionIVARepository;
    private final PuntoVentaRepository puntoVentaRepository;
    private final TipoMonedaRepository tipoMonedaRepository;
    private final ListaPrecioArticuloRepository listaPrecioArticuloRepository;



    @GetMapping("/clientes/buscar")
    public PaginaDTO<ClienteOpcionDTO> buscarClientes(
            @RequestParam(defaultValue = "") String texto,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "8") int size) {

        var pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 50), Sort.by("denominacion"));
        return PaginaDTO.de(
                clienteRepository.findByDenominacionContainingIgnoreCase(texto.trim(), pageable),
                c -> new ClienteOpcionDTO(c.getId(), c.getDenominacion(), c.getCuitCuil()));
    }

    @GetMapping("/articulos/buscar")
    public PaginaDTO<ArticuloOpcionDTO> buscarArticulos(
            @RequestParam(defaultValue = "") String texto,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "8") int size) {

        var pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 50),
                Sort.by("articulo.denominacion"));
        return PaginaDTO.de(
                listaPrecioArticuloRepository.buscar(LISTA_PRECIO_ID, texto.trim(), pageable),
                lpa -> new ArticuloOpcionDTO(
                        lpa.getArticulo().getId(), lpa.getArticulo().getCodigo(),
                        lpa.getArticulo().getDenominacion(), lpa.getPrecioVenta()));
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