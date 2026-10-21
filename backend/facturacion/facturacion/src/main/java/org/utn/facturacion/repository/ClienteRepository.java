package org.utn.facturacion.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.utn.facturacion.entity.Cliente;

public interface ClienteRepository extends JpaRepository<Cliente, Long>{
}
