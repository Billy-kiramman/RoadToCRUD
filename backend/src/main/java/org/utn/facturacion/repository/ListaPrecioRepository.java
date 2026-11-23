package org.utn.facturacion.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.utn.facturacion.entity.ListaPrecio;

public interface ListaPrecioRepository extends JpaRepository<ListaPrecio, Long> {
}