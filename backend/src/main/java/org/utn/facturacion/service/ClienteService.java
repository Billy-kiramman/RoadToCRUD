package org.utn.facturacion.service;

import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.utn.facturacion.dto.ClienteOpcionDTO;
import org.utn.facturacion.dto.ClienteRequestDTO;
import org.utn.facturacion.entity.*;
import org.utn.facturacion.exception.ResourceNotFoundException;
import org.utn.facturacion.repository.ClienteRepository;
import org.utn.facturacion.repository.CondicionIVARepository;

@Service
@RequiredArgsConstructor
public class ClienteService {

    private final EntityManager em;
    private final ClienteRepository clienteRepository;
    private final CondicionIVARepository condicionIVARepository;

    @Transactional
    public ClienteOpcionDTO crear(ClienteRequestDTO dto) {
        String documento = dto.getCuitCuil().replaceAll("\\D", "");   // se guarda solo con dígitos

        CondicionIVA condicion = condicionIVARepository.findById(dto.getCondicionIvaId())
                .orElseThrow(() -> new ResourceNotFoundException("Condición IVA " + dto.getCondicionIvaId() + " no encontrada"));

        validarDocumento(documento, condicion.getCodigoAfip());
        if (clienteRepository.existsByCuitCuil(documento)) {
            throw new IllegalStateException("Ya existe un cliente con el documento " + documento);
        }

        Contacto contacto = new Contacto();
        contacto.setEmail(dto.getEmail().trim());
        contacto.setTelefono(vacioANulo(dto.getTelefono()));
        contacto.setCelular(vacioANulo(dto.getCelular()));
        em.persist(contacto);

        Domicilio domicilio = new Domicilio();
        domicilio.setNombreCalle(dto.getCalle().trim());
        domicilio.setNumeroCalle(dto.getNumeroCalle().trim());
        em.persist(domicilio);

        Cliente cliente = new Cliente();
        cliente.setDenominacion(dto.getDenominacion().trim());
        cliente.setCuitCuil(documento);
        cliente.setContacto(contacto);
        cliente.setDomicilio(domicilio);
        cliente.setCondicionIva(condicion);

        Usuario usuario = em.find(Usuario.class, 1L);
        if (usuario != null) {
            cliente.setUsuarioCarga(usuario);
            cliente.setUsuarioModificacion(usuario);
        }
        em.persist(cliente);

        return new ClienteOpcionDTO(cliente.getId(), cliente.getDenominacion(), cliente.getCuitCuil(),
                null, condicion.getId());
    }

    private String vacioANulo(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private void validarDocumento(String doc, int condicionArca) {
        boolean esCuit = doc.length() == 11;
        boolean esDni = doc.length() == 7 || doc.length() == 8;

        if (!esCuit && !esDni) {
            throw new IllegalStateException("El documento debe ser un DNI (7 u 8 dígitos) o un CUIT/CUIL (11 dígitos)");
        }
        if (esCuit && !cuitValido(doc)) {
            throw new IllegalStateException("El CUIT/CUIL ingresado no es válido (dígito verificador incorrecto)");
        }
        boolean exigeCuit = condicionArca == 1 || condicionArca == 6 || condicionArca == 13 || condicionArca == 16;
        if (exigeCuit && !esCuit) {
            throw new IllegalStateException("Un Responsable Inscripto o Monotributista necesita un CUIT de 11 dígitos");
        }
    }


    private boolean cuitValido(String cuit) {
        int[] pesos = {5, 4, 3, 2, 7, 6, 5, 4, 3, 2};
        int suma = 0;
        for (int i = 0; i < 10; i++) {
            suma += Character.getNumericValue(cuit.charAt(i)) * pesos[i];
        }
        int resto = suma % 11;
        int digito = resto == 0 ? 0 : (resto == 1 ? 9 : 11 - resto);
        return digito == Character.getNumericValue(cuit.charAt(10));
    }
}