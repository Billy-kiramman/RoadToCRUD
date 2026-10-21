package org.utn.facturacion.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.utn.facturacion.entity.Articulo;

public interface ArticuloRepository extends JpaRepository<Articulo, Long> {
}
