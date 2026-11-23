package org.utn.facturacion.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.utn.facturacion.dto.ClienteOpcionDTO;
import org.utn.facturacion.dto.ClienteRequestDTO;
import org.utn.facturacion.service.ClienteService;

import java.net.URI;

@RestController
@RequestMapping("/api/clientes")
@RequiredArgsConstructor
public class ClienteRestController {

    private final ClienteService clienteService;

    @PostMapping
    public ResponseEntity<ClienteOpcionDTO> crear(@Valid @RequestBody ClienteRequestDTO dto) {
        ClienteOpcionDTO cliente = clienteService.crear(dto);
        return ResponseEntity.created(URI.create("/api/clientes/" + cliente.id())).body(cliente);   // 201
    }
}