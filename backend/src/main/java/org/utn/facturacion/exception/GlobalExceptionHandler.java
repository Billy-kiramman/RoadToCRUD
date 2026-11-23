package org.utn.facturacion.exception;

import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.utn.facturacion.arca.ArcaException;
import org.utn.facturacion.arca.ArcaRechazoException;
import org.utn.facturacion.dto.ApiError;

import java.util.LinkedHashMap;
import java.util.Map;

@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(ResourceNotFoundException.class)
    public ResponseEntity<ApiError> handleNotFound(ResourceNotFoundException ex) {
        return construir(HttpStatus.NOT_FOUND, ex.getMessage());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiError> handleValidation(MethodArgumentNotValidException ex) {
        Map<String, String> errores = new LinkedHashMap<>();
        ex.getBindingResult().getFieldErrors()
                .forEach(e -> errores.putIfAbsent(e.getField(), e.getDefaultMessage()));
        return ResponseEntity.badRequest().body(new ApiError(400, "Hay datos inválidos", errores));
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class})
    public ResponseEntity<ApiError> handleRequestInvalida(Exception ex) {
        return construir(HttpStatus.BAD_REQUEST, "La petición es inválida: revisá el formato de los datos enviados");
    }

    @ExceptionHandler(IllegalStateException.class)
    public ResponseEntity<ApiError> handleIllegalState(IllegalStateException ex) {
        return construir(HttpStatus.CONFLICT, ex.getMessage());
    }

    @ExceptionHandler(ArcaRechazoException.class)
    public ResponseEntity<ApiError> handleRechazoArca(ArcaRechazoException ex) {
        return construir(HttpStatus.UNPROCESSABLE_ENTITY, ex.getMessage());   // 422
    }

    @ExceptionHandler(ArcaException.class)
    public ResponseEntity<ApiError> handleErrorArca(ArcaException ex) {
        log.error("Error de comunicación con ARCA", ex);
        return construir(HttpStatus.BAD_GATEWAY, ex.getMessage());            // 502
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ApiError> handleIntegridad(DataIntegrityViolationException ex) {
        log.error("Violación de integridad de datos", ex);
        return construir(HttpStatus.CONFLICT, "No se pudo guardar: los datos violan una restricción de la base de datos");
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiError> handleGeneral(Exception ex) {
        // 404 de rutas inexistentes, 405, parámetros faltantes, etc. conservan su código HTTP
        if (ex instanceof org.springframework.web.ErrorResponse errorResponse) {
            HttpStatusCode status = errorResponse.getStatusCode();
            String detalle = errorResponse.getBody().getDetail();
            return ResponseEntity.status(status)
                    .body(new ApiError(status.value(), detalle != null ? detalle : "Petición inválida", null));
        }
        log.error("Error inesperado", ex);
        return construir(HttpStatus.INTERNAL_SERVER_ERROR, "Error interno del servidor. Revisá el log del backend.");
    }

    private ResponseEntity<ApiError> construir(HttpStatus status, String mensaje) {
        return ResponseEntity.status(status).body(new ApiError(status.value(), mensaje, null));
    }
}