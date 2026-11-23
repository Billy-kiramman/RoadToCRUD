package org.utn.facturacion.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.utn.facturacion.entity.ListaPrecioArticulo;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ListaPrecioArticuloRepository extends JpaRepository<ListaPrecioArticulo, Long> {


    @Query("SELECT l FROM ListaPrecioArticulo l " +
            "WHERE l.articulo.id = :articuloId AND l.listaPrecio.id = :listaId " +
            "AND (l.fechaBaja IS NULL OR l.fechaBaja > CURRENT_TIMESTAMP)")
    Optional<ListaPrecioArticulo> buscarVigente(@Param("articuloId") Long articuloId,
                                                @Param("listaId") Long listaId);



    @Query("SELECT l FROM ListaPrecioArticulo l JOIN l.articulo a " +
            "WHERE l.listaPrecio.id = :listaId " +
            "AND (:rubroId = 0 OR a.rubro.id = :rubroId) " +
            "AND (l.fechaBaja IS NULL OR l.fechaBaja > CURRENT_TIMESTAMP) " +
            "AND (a.fechaBaja IS NULL OR a.fechaBaja > CURRENT_TIMESTAMP) " +
            "AND (LOWER(a.denominacion) LIKE LOWER(CONCAT('%', :texto, '%')) " +
            "OR LOWER(a.codigo) LIKE LOWER(CONCAT('%', :texto, '%')))")
    Page<ListaPrecioArticulo> buscar(@Param("listaId") Long listaId,
                                     @Param("rubroId") Long rubroId,
                                     @Param("texto") String texto,
                                     Pageable pageable);


    @Query("SELECT l FROM ListaPrecioArticulo l " +
            "WHERE l.listaPrecio.id = :listaId AND l.articulo.id IN :articuloIds " +
            "AND (l.fechaBaja IS NULL OR l.fechaBaja > CURRENT_TIMESTAMP)")
    List<ListaPrecioArticulo> buscarVigentes(@Param("listaId") Long listaId,
                                             @Param("articuloIds") Collection<Long> articuloIds);
}