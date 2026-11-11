package org.utn.facturacion.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.utn.facturacion.entity.Cliente;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;



public interface ClienteRepository extends JpaRepository<Cliente, Long> {

    Page<Cliente> findByDenominacionContainingIgnoreCase(String denominacion, Pageable pageable);
}