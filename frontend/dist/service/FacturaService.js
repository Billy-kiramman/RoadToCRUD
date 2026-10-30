export class ApiError extends Error {
    constructor(message, status, errores) {
        super(message);
        this.status = status;
        this.errores = errores;
        this.name = "ApiError";
    }
}
export class FacturaService {
    constructor() {
        this.baseUrl = "http://localhost:8080/api";
        this.url = `${this.baseUrl}/facturas`;
    }
    async request(url, options) {
        let response;
        try {
            response = await fetch(url, options);
        }
        catch {
            throw new ApiError("No se pudo conectar con el servidor. Verificá que el backend esté levantado en http://localhost:8080", 0);
        }
        const texto = await response.text();
        if (!response.ok) {
            throw this.crearError(texto, response.status);
        }
        return (texto ? JSON.parse(texto) : undefined);
    }
    crearError(texto, status) {
        try {
            const json = JSON.parse(texto);
            return new ApiError(json.message ?? `Error ${status}`, status, json.errores);
        }
        catch {
            return new ApiError(texto || `Error ${status}`, status);
        }
    }
    async obtenerFacturas(filtros = {}) {
        const params = new URLSearchParams();
        if (filtros.fechaDesde)
            params.append("fechaDesde", filtros.fechaDesde);
        if (filtros.fechaHasta)
            params.append("fechaHasta", filtros.fechaHasta);
        if (filtros.estado)
            params.append("estado", filtros.estado);
        if (filtros.montoMinimo !== undefined) {
            params.append("montoMinimo", filtros.montoMinimo.toString());
        }
        const query = params.toString();
        const urlConsulta = query ? `${this.url}/filtradas?${query}` : this.url;
        return this.request(urlConsulta);
    }
    async crearFactura(factura) {
        return this.request(this.url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(factura)
        });
    }
    async actualizarEstado(id, estado, observaciones) {
        const body = { estado, observaciones };
        return this.request(`${this.url}/${id}/estado`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        });
    }
    async eliminarFactura(id) {
        return this.request(`${this.url}/${id}`, { method: "DELETE" });
    }
    obtenerClientes() {
        return this.request(`${this.baseUrl}/catalogos/clientes`);
    }
    obtenerCondicionesIva() {
        return this.request(`${this.baseUrl}/catalogos/condiciones-iva`);
    }
    obtenerPuntosVenta() {
        return this.request(`${this.baseUrl}/catalogos/puntos-venta`);
    }
    obtenerTiposMoneda() {
        return this.request(`${this.baseUrl}/catalogos/tipos-moneda`);
    }
    obtenerArticulos() {
        return this.request(`${this.baseUrl}/catalogos/articulos`);
    }
}
//# sourceMappingURL=FacturaService.js.map