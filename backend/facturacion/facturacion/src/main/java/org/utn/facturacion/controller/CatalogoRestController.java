package org.utn.facturacion.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.utn.facturacion.dto.ArticuloOpcionDTO;
import org.utn.facturacion.dto.OpcionDTO;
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

    @GetMapping("/clientes")
    public List<OpcionDTO> clientes() {
        return clienteRepository.findAll().stream()
                .map(c -> new OpcionDTO(c.getId(), c.getDenominacion() + " (" + c.getCuitCuil() + ")"))
                .sorted(Comparator.comparing(OpcionDTO::descripcion, String.CASE_INSENSITIVE_ORDER))
                .toList();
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
                .map(p -> new OpcionDTO(p.getId(), p.getDescripcion()))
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

    @GetMapping("/articulos")
    public List<ArticuloOpcionDTO> articulos() {
        return listaPrecioArticuloRepository.findByListaPrecioId(LISTA_PRECIO_ID).stream()
                .map(lpa -> new ArticuloOpcionDTO(
                        lpa.getArticulo().getId(),
                        lpa.getArticulo().getCodigo(),
                        lpa.getArticulo().getDenominacion(),
                        lpa.getPrecioVenta()))
                .sorted(Comparator.comparing(ArticuloOpcionDTO::denominacion, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }
}
