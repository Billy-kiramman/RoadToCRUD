package org.utn.facturacion.arca;

public class ArcaRechazoException extends RuntimeException {
    public ArcaRechazoException(String mensaje) {
        super(mensaje);
    }
}