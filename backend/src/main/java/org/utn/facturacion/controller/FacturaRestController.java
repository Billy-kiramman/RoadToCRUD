package org.utn.facturacion.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.utn.facturacion.dto.FacturaEstadoRequestDTO;
import org.utn.facturacion.dto.FacturaReporteDTO;
import org.utn.facturacion.dto.FacturaRequestDTO;
import org.utn.facturacion.service.FacturaService;

import java.net.URI;
import java.util.Date;
import java.util.List;

@RestController
@RequestMapping("/api/facturas")
@RequiredArgsConstructor
public class FacturaRestController {

    private final FacturaService facturaService;

    @GetMapping
    public List<FacturaReporteDTO> getFacturas() {
        return facturaService.obtenerReporteFacturas();
    }

    @GetMapping("/filtradas")
    public List<FacturaReporteDTO> getFacturasFiltradas(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) Date fechaDesde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) Date fechaHasta,
            @RequestParam(required = false) String estado,
            @RequestParam(required = false) Double montoMinimo
    ) {
        return facturaService.obtenerReporteFacturas(fechaDesde, fechaHasta, estado, montoMinimo);
    }

    @GetMapping("/{id}")
    public FacturaRequestDTO getFactura(@PathVariable Long id) {
        return facturaService.obtenerFactura(id);
    }

    @PostMapping
    public ResponseEntity<FacturaReporteDTO> crearFactura(@Valid @RequestBody FacturaRequestDTO dto) {
        FacturaReporteDTO reporte = facturaService.crearFactura(dto);
        return ResponseEntity
                .created(URI.create("/api/facturas/" + reporte.getId()))   // 201 + header Location
                .body(reporte);
    }

    @PutMapping("/{id}")
    public ResponseEntity<FacturaReporteDTO> actualizarFactura(
            @PathVariable Long id,
            @Valid @RequestBody FacturaRequestDTO dto
    ) {
        return ResponseEntity.ok(facturaService.actualizarFactura(id, dto)); // 200
    }

    @PatchMapping("/{id}/estado")
    public ResponseEntity<FacturaReporteDTO> cambiarEstado(
            @PathVariable Long id,
            @Valid @RequestBody FacturaEstadoRequestDTO dto
    ) {
        return ResponseEntity.ok(facturaService.cambiarEstado(id, dto)); // 200
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminarFactura(@PathVariable Long id) {
        facturaService.eliminarFactura(id);
        return ResponseEntity.noContent().build(); // 204
    }
}