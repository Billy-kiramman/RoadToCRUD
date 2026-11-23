package org.utn.facturacion.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.utn.facturacion.entity.Articulo;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ArticuloRepository extends JpaRepository<Articulo, Long> {
    @Query("""
        SELECT a
        FROM Articulo a
        WHERE (:rubroId = 0 OR a.rubro.id = :rubroId)
        AND (
            LOWER(a.denominacion) LIKE LOWER(CONCAT('%', :texto, '%'))
            OR LOWER(a.codigo) LIKE LOWER(CONCAT('%', :texto, '%'))
        )
        AND (a.fechaBaja IS NULL OR a.fechaBaja > CURRENT_TIMESTAMP)
    """)
    Page<Articulo> buscar(
            @Param("rubroId") Long rubroId,
            @Param("texto") String texto,
            Pageable pageable
    );
}
