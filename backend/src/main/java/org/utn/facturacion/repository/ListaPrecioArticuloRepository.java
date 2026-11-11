package org.utn.facturacion.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.utn.facturacion.entity.ListaPrecioArticulo;

import java.util.List;
import java.util.Optional;

public interface ListaPrecioArticuloRepository extends JpaRepository<ListaPrecioArticulo, Long> {

    Optional<ListaPrecioArticulo> findByArticuloIdAndListaPrecioId(Long articuloId, Long listaPrecioId);

    List<ListaPrecioArticulo> findByListaPrecioId(Long listaPrecioId);

    @Query("SELECT l FROM ListaPrecioArticulo l JOIN l.articulo a " +
            "WHERE l.listaPrecio.id = :listaId AND " +
            "(LOWER(a.denominacion) LIKE LOWER(CONCAT('%', :texto, '%')) " +
            "OR LOWER(a.codigo) LIKE LOWER(CONCAT('%', :texto, '%')))")
    Page<ListaPrecioArticulo> buscar(@Param("listaId") Long listaId,
                                     @Param("texto") String texto,
                                     Pageable pageable);
}