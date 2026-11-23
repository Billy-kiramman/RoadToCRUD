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
    async conectar(url, options) {
        try {
            return await fetch(url, options);
        }
        catch {
            throw new ApiError("No se pudo conectar con el servidor. Verificá que el backend esté levantado en http://localhost:8080", 0);
        }
    }
    async request(url, options) {
        const response = await this.conectar(url, options);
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
    json(metodo, cuerpo) {
        return {
            method: metodo,
            headers: { "Content-Type": "application/json" },
            body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo)
        };
    }
    buscarFacturas(filtros = {}, pagina = 0, tamanio = 10) {
        const params = new URLSearchParams({ page: String(pagina), size: String(tamanio) });
        if (filtros.numero !== undefined)
            params.append("numero", String(filtros.numero));
        if (filtros.fechaDesde)
            params.append("fechaDesde", filtros.fechaDesde);
        if (filtros.fechaHasta)
            params.append("fechaHasta", filtros.fechaHasta);
        if (filtros.clienteId !== undefined)
            params.append("clienteId", String(filtros.clienteId));
        if (filtros.informada !== undefined)
            params.append("informada", String(filtros.informada));
        if (filtros.estado)
            params.append("estado", filtros.estado);
        return this.request(`${this.url}?${params.toString()}`);
    }
    obtenerFactura(id) {
        return this.request(`${this.url}/${id}`);
    }
    crearFactura(factura) {
        return this.request(this.url, this.json("POST", factura));
    }
    actualizarFactura(id, factura) {
        return this.request(`${this.url}/${id}`, this.json("PUT", factura));
    }
    informarFactura(id) {
        return this.request(`${this.url}/${id}/informar`, { method: "POST" });
    }
    actualizarEstado(id, estado, observaciones) {
        const body = { estado, observaciones };
        return this.request(`${this.url}/${id}/estado`, this.json("PATCH", body));
    }
    eliminarFactura(id) {
        return this.request(`${this.url}/${id}`, { method: "DELETE" });
    }
    async descargarPdf(id) {
        const response = await this.conectar(`${this.url}/${id}/pdf`);
        if (!response.ok) {
            throw this.crearError(await response.text(), response.status);
        }
        return response.blob();
    }
    buscarClientes(texto, pagina = 0, tamanio = 8) {
        const params = new URLSearchParams({ texto, page: String(pagina), size: String(tamanio) });
        return this.request(`${this.baseUrl}/catalogos/clientes/buscar?${params.toString()}`);
    }
    obtenerConsumidorFinal() {
        return this.request(`${this.baseUrl}/catalogos/clientes/consumidor-final`);
    }
    obtenerListasPrecio() {
        return this.request(`${this.baseUrl}/catalogos/listas-precio`);
    }
    buscarArticulos(listaPrecioId, rubroId, texto, pagina = 0, tamanio = 10) {
        const params = new URLSearchParams({
            listaPrecioId: String(listaPrecioId),
            rubroId: String(rubroId),
            texto,
            page: String(pagina),
            size: String(tamanio)
        });
        return this.request(`${this.baseUrl}/catalogos/articulos/buscar?${params.toString()}`);
    }
    obtenerPrecios(listaPrecioId, articuloIds) {
        const params = new URLSearchParams({
            listaPrecioId: String(listaPrecioId),
            articuloIds: articuloIds.join(",")
        });
        return this.request(`${this.baseUrl}/catalogos/precios?${params.toString()}`);
    }
    obtenerTiposComprobante(condicionIvaId) {
        return this.request(`${this.baseUrl}/catalogos/tipos-comprobante?condicionIvaId=${condicionIvaId}`);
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
    obtenerRubros() {
        return this.request(`${this.baseUrl}/catalogos/rubros`);
    }
    crearCliente(cliente) {
        return this.request(`${this.baseUrl}/clientes`, this.json("POST", cliente));
    }
}
//# sourceMappingURL=FacturaService.js.map