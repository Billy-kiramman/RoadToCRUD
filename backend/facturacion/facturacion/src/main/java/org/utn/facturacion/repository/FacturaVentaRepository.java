package org.utn.facturacion.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.utn.facturacion.entity.FacturaVenta;

public interface FacturaVentaRepository extends JpaRepository<FacturaVenta, Long>{
}
