package org.utn.facturacion.entity;

import jakarta.persistence.*;
import lombok.*;

import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "lista_precio", schema = "modelo",
        uniqueConstraints = @UniqueConstraint(name = "uk_lista_precio_codigo", columnNames = "codigo"))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@EqualsAndHashCode(callSuper = true, exclude = {"articulos"})
@ToString(exclude = {"articulos"})
public class ListaPrecio extends AuditoriaApp {

    @Column(nullable = false)
    private String codigo;

    @Column(nullable = false)
    private String denominacion;


    @Column(length = 20)
    private String tipo;

    @Column(name = "porcentaje_descuento")
    private Double porcentajeDescuento;


    @OneToMany(mappedBy = "listaPrecio")
    @Builder.Default
    private List<ListaPrecioArticulo> articulos = new ArrayList<>();
}