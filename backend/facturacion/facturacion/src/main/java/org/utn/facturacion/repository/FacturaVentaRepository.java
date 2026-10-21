package org.utn.facturacion.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.utn.facturacion.entity.FacturaVenta;

public interface FacturaVentaRepository extends JpaRepository<FacturaVenta, Long>{
    @Query("Select COALESCE(MAX(f.numero), 0) from FacturaVenta f where f.puntoVenta.id = :puntoVentaId")
    Long obtenerUltimoNumero(@Param("puntoVentaId") Long puntoVentaId);
}
