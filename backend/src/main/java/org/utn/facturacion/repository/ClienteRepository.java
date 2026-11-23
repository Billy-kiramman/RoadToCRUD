package org.utn.facturacion.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.utn.facturacion.entity.Cliente;

import java.util.Optional;

public interface ClienteRepository extends JpaRepository<Cliente, Long> {

    Page<Cliente> findByDenominacionContainingIgnoreCase(String denominacion, Pageable pageable);

    Optional<Cliente> findFirstByDenominacionIgnoreCase(String denominacion);

    boolean existsByCuitCuil(String cuitCuil);
}