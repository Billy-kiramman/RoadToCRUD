package org.utn.facturacion.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.utn.facturacion.entity.CondicionIVA;

import java.util.Optional;

public interface CondicionIVARepository extends JpaRepository<CondicionIVA, Long> {

    Optional<CondicionIVA> findFirstByCodigoAfip(int codigoAfip);
}