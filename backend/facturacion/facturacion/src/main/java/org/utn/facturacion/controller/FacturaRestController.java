package org.utn.facturacion.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.Value;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.utn.facturacion.dto.FacturaReporteDTO;
import org.utn.facturacion.dto.FacturaRequestDTO;
import org.utn.facturacion.service.FacturaService;

import java.util.List;
import java.util.Date;
@CrossOrigin(origins = {"http://localhost:5500", "http://127.0.0.1:5500"})
@RestController
@RequestMapping("/api/facturas")
@RequiredArgsConstructor
public class FacturaRestController {
    private final FacturaService facturaService;

    @GetMapping
    public List<FacturaReporteDTO> getFacturas(){
        return facturaService.obtenerReporteFacturas();
    }

    @GetMapping("/filtradas")
    public List<FacturaReporteDTO> getFacturasFiltradas(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)Date fechaDesde,

            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) Date fechaHasta,

            @RequestParam(required = false) String estado,
            @RequestParam(required = false) Double montoMinimo
    ){
        return facturaService.obtenerReporteFacturas(fechaDesde, fechaHasta, estado, montoMinimo);
    }
    @PostMapping
    public ResponseEntity<FacturaReporteDTO> crearFactura(@Valid @RequestBody FacturaRequestDTO dto){
        FacturaReporteDTO reporte = facturaService.crearFactura(dto);
        return ResponseEntity.status(HttpStatus.CREATED).body(reporte);
    }

    @PutMapping("/{id}")
    public ResponseEntity<FacturaReporteDTO> actualizarFactura(
            @PathVariable Long id,
            @Valid @RequestBody FacturaRequestDTO dto
    ){
        FacturaReporteDTO reporte = facturaService.actualizarFactura(id, dto);
        return ResponseEntity.ok(reporte);

    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminarFactura(@PathVariable Long id) {
        facturaService.eliminarFactura(id);
        return ResponseEntity.noContent().build();
    }

    // --- PUT: Anular factura ---
    @PutMapping("/{id}/anular")
    public ResponseEntity<Void> anularFactura(@PathVariable Long id) {
        facturaService.anularFactura(id);
        return ResponseEntity.ok().build();
    }
}
