package org.utn.facturacion.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.utn.facturacion.entity.TipoMoneda;

public interface TipoMonedaRepository extends JpaRepository<TipoMoneda, Long> {
}
