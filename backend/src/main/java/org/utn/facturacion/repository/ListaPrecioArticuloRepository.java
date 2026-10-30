package org.utn.facturacion.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.utn.facturacion.entity.ListaPrecioArticulo;

import java.util.List;
import java.util.Optional;

public interface ListaPrecioArticuloRepository extends JpaRepository<ListaPrecioArticulo, Long> {

    Optional<ListaPrecioArticulo> findByArticuloIdAndListaPrecioId(Long articuloId, Long listaPrecioId);

    List<ListaPrecioArticulo> findByListaPrecioId(Long listaPrecioId);
}
