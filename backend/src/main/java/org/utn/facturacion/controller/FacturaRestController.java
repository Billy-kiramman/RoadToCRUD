package org.utn.facturacion.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.utn.facturacion.dto.*;
import org.utn.facturacion.service.FacturaPdfService;
import org.utn.facturacion.service.FacturaService;

import java.net.URI;
import java.util.Date;

@RestController
@RequestMapping("/api/facturas")
@RequiredArgsConstructor
public class FacturaRestController {

    private final FacturaService facturaService;
    private final FacturaPdfService facturaPdfService;

    @GetMapping
    public PaginaDTO<FacturaReporteDTO> buscar(
            @RequestParam(required = false) Long numero,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) Date fechaDesde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) Date fechaHasta,
            @RequestParam(required = false) Long clienteId,
            @RequestParam(required = false) Boolean informada,
            @RequestParam(required = false) String estado,
            @RequestParam(required = false) Double montoMinimo,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size
    ) {
        FacturaFiltroDTO filtro = new FacturaFiltroDTO(numero, fechaDesde, fechaHasta, clienteId, informada, estado, montoMinimo);
        return facturaService.buscarFacturas(filtro, page, size);
    }

    @GetMapping("/{id}")
    public FacturaEdicionDTO getFactura(@PathVariable Long id) {
        return facturaService.obtenerFactura(id);
    }

    @PostMapping
    public ResponseEntity<FacturaReporteDTO> crearFactura(@Valid @RequestBody FacturaRequestDTO dto) {
        FacturaReporteDTO reporte = facturaService.crearFactura(dto);
        return ResponseEntity.created(URI.create("/api/facturas/" + reporte.getId())).body(reporte); // 201
    }

    @PutMapping("/{id}")
    public ResponseEntity<FacturaReporteDTO> actualizarFactura(@PathVariable Long id,
                                                               @Valid @RequestBody FacturaRequestDTO dto) {
        return ResponseEntity.ok(facturaService.actualizarFactura(id, dto)); // 200
    }

    @PostMapping("/{id}/informar")
    public ResponseEntity<FacturaReporteDTO> informar(@PathVariable Long id) {
        return ResponseEntity.ok(facturaService.informarFactura(id)); // 200
    }

    @PatchMapping("/{id}/estado")
    public ResponseEntity<FacturaReporteDTO> cambiarEstado(@PathVariable Long id,
                                                           @Valid @RequestBody FacturaEstadoRequestDTO dto) {
        return ResponseEntity.ok(facturaService.cambiarEstado(id, dto)); // 200
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminarFactura(@PathVariable Long id) {
        facturaService.eliminarFactura(id);
        return ResponseEntity.noContent().build(); // 204
    }


    @GetMapping("/{id}/pdf")
    public ResponseEntity<byte[]> pdf(@PathVariable Long id) {
        byte[] pdf = facturaPdfService.generar(id);
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"factura-" + id + ".pdf\"")
                .body(pdf);
    }
}