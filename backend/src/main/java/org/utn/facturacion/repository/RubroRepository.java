package org.utn.facturacion.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.utn.facturacion.entity.Rubro;

public interface RubroRepository extends JpaRepository<Rubro, Long> {
}