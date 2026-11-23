// ConsumidorFinalInitializer.java
package org.utn.facturacion.config;

import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.utn.facturacion.entity.*;

import java.util.List;


@Component
@RequiredArgsConstructor
public class ConsumidorFinalInitializer implements ApplicationRunner {

    public static final String DENOMINACION = "Consumidor Final";
    private static final int CODIGO_ARCA_CONSUMIDOR_FINAL = 5;

    private final EntityManager em;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        Long existentes = em.createQuery(
                        "SELECT COUNT(c) FROM Cliente c WHERE LOWER(c.denominacion) = LOWER(:d)", Long.class)
                .setParameter("d", DENOMINACION)
                .getSingleResult();
        if (existentes > 0) return;

        Contacto contacto = new Contacto();
        contacto.setEmail("consumidor.final@sin-datos.local");
        em.persist(contacto);

        Domicilio domicilio = new Domicilio();
        domicilio.setNombreCalle("-");
        domicilio.setNumeroCalle("0");
        em.persist(domicilio);

        Cliente cliente = new Cliente();
        cliente.setDenominacion(DENOMINACION);
        cliente.setCuitCuil("0");
        cliente.setContacto(contacto);
        cliente.setDomicilio(domicilio);

        List<CondicionIVA> ivas = em.createQuery(
                        "SELECT ci FROM CondicionIVA ci WHERE ci.codigoAfip = :c", CondicionIVA.class)
                .setParameter("c", CODIGO_ARCA_CONSUMIDOR_FINAL)
                .setMaxResults(1)
                .getResultList();
        if (!ivas.isEmpty()) cliente.setCondicionIva(ivas.get(0));


        List<ListaPrecio> listas = em.createQuery(
                        "SELECT l FROM ListaPrecio l ORDER BY CASE WHEN l.tipo = 'MINORISTA' THEN 0 ELSE 1 END, l.id",
                        ListaPrecio.class)
                .setMaxResults(1)
                .getResultList();
        if (!listas.isEmpty()) cliente.setListaPrecio(listas.get(0));

        Usuario usuario = em.find(Usuario.class, 1L);
        if (usuario != null) {
            cliente.setUsuarioCarga(usuario);
            cliente.setUsuarioModificacion(usuario);
        }
        em.persist(cliente);
    }
}