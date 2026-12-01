package org.utn.facturacion.service;

import org.springframework.stereotype.Component;
import org.utn.facturacion.dto.ListaPrecioArticuloDTO;
import org.utn.facturacion.entity.ListaPrecioArticulo;


@Component
public class ListaPrecioArticuloMapper {

    public ListaPrecioArticuloDTO aDto(ListaPrecioArticulo lpa) {
        var articulo = lpa.getArticulo();
        return new ListaPrecioArticuloDTO(
                lpa.getId(), lpa.getListaPrecio().getId(), articulo.getId(),
                articulo.getCodigo(), articulo.getDenominacion(),
                articulo.getRubro() == null ? "" : articulo.getRubro().getDenominacion(),
                lpa.getPrecioVenta());
    }
}