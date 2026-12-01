-- Precios de la lista Mayorista (id 3): precio Minorista menos su porcentaje de descuento.
-- Ejecutar una vez despues de restaurar el catalogo. Se puede repetir sin problema.
UPDATE modelo.lista_precio_articulo l3
SET precioventa = ROUND((l1.precioventa * (1 - lp.porcentaje_descuento / 100))::numeric, 2)
FROM modelo.lista_precio_articulo l1, modelo.lista_precio lp
WHERE l3.lista_precio_id = 3 AND lp.id = 3
  AND l1.lista_precio_id = 1 AND l1.articulo_id = l3.articulo_id;