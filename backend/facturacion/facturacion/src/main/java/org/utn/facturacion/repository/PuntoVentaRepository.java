package org.utn.facturacion.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.utn.facturacion.entity.PuntoVenta;

public interface PuntoVentaRepository extends JpaRepository<PuntoVenta, Long> {
}
