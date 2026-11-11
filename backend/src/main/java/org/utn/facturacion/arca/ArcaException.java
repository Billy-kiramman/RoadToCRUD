package org.utn.facturacion.arca;

public class ArcaException extends RuntimeException {
    public ArcaException(String mensaje, Throwable causa) {
        super(mensaje, causa);
    }
}