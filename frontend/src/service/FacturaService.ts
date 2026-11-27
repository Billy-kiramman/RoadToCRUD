import type {
    ClienteOpcionDTO,
    ClienteRequestDTO,
    ConsumidorFinalDTO,
    ErrorResponseDTO,
    FacturaEdicionDTO,
    FacturaEstadoRequestDTO,
    FacturaFiltrosDTO,
    FacturaReporteDTO,
    FacturaRequestDTO,
    ListaOpcionDTO,
    ListaPrecioArticuloDTO,
    OpcionDTO,
    OpcionesTipoDTO,
    PaginaDTO
} from "../models/factura.dto.js";

export class ApiError extends Error {
    constructor(
        message: string,
        public readonly status: number,
        public readonly errores?: Record<string, string>
    ) {
        super(message);
        this.name = "ApiError";
    }
}

export class FacturaService {

    private readonly baseUrl = "http://localhost:8080/api";
    private readonly url = `${this.baseUrl}/facturas`;

    private async conectar(url: string, options?: RequestInit): Promise<Response> {
        try {
            return await fetch(url, options);
        } catch {
            throw new ApiError(
                "No se pudo conectar con el servidor. Verificá que el backend esté levantado en http://localhost:8080",
                0
            );
        }
    }

    private async request<T>(url: string, options?: RequestInit): Promise<T> {
        const response = await this.conectar(url, options);
        const texto = await response.text();

        if (!response.ok) {
            throw this.crearError(texto, response.status);
        }
        return (texto ? JSON.parse(texto) : undefined) as T;
    }

    private crearError(texto: string, status: number): ApiError {
        try {
            const json = JSON.parse(texto) as Partial<ErrorResponseDTO>;
            return new ApiError(json.message ?? `Error ${status}`, status, json.errores);
        } catch {
            return new ApiError(texto || `Error ${status}`, status);
        }
    }

    private json(metodo: string, cuerpo?: unknown): RequestInit {
        return {
            method: metodo,
            headers: { "Content-Type": "application/json" },
            body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo)
        };
    }

    
    buscarFacturas(filtros: FacturaFiltrosDTO = {}, pagina = 0, tamanio = 10): Promise<PaginaDTO<FacturaReporteDTO>> {
        const params = new URLSearchParams({ page: String(pagina), size: String(tamanio) });

        if (filtros.numero !== undefined) params.append("numero", String(filtros.numero));
        if (filtros.fechaDesde) params.append("fechaDesde", filtros.fechaDesde);
        if (filtros.fechaHasta) params.append("fechaHasta", filtros.fechaHasta);
        if (filtros.clienteId !== undefined) params.append("clienteId", String(filtros.clienteId));
        if (filtros.informada !== undefined) params.append("informada", String(filtros.informada));
        if (filtros.estado) params.append("estado", filtros.estado);

        return this.request<PaginaDTO<FacturaReporteDTO>>(`${this.url}?${params.toString()}`);
    }

    obtenerFactura(id: number): Promise<FacturaEdicionDTO> {
        return this.request<FacturaEdicionDTO>(`${this.url}/${id}`);
    }

    crearFactura(factura: FacturaRequestDTO): Promise<FacturaReporteDTO> {
        return this.request<FacturaReporteDTO>(this.url, this.json("POST", factura));
    }

    actualizarFactura(id: number, factura: FacturaRequestDTO): Promise<FacturaReporteDTO> {
        return this.request<FacturaReporteDTO>(`${this.url}/${id}`, this.json("PUT", factura));
    }

    informarFactura(id: number): Promise<FacturaReporteDTO> {
        return this.request<FacturaReporteDTO>(`${this.url}/${id}/informar`, { method: "POST" });
    }

    actualizarEstado(id: number, estado: string, observaciones?: string): Promise<FacturaReporteDTO> {
        const body: FacturaEstadoRequestDTO = { estado, observaciones };
        return this.request<FacturaReporteDTO>(`${this.url}/${id}/estado`, this.json("PATCH", body));
    }

    eliminarFactura(id: number): Promise<void> {
        return this.request<void>(`${this.url}/${id}`, { method: "DELETE" });
    }

    async descargarPdf(id: number): Promise<Blob> {
        const response = await this.conectar(`${this.url}/${id}/pdf`);
        if (!response.ok) {
            throw this.crearError(await response.text(), response.status);
        }
        return response.blob();
    }

   

    buscarClientes(texto: string, pagina = 0, tamanio = 8): Promise<PaginaDTO<ClienteOpcionDTO>> {
        const params = new URLSearchParams({ texto, page: String(pagina), size: String(tamanio) });
        return this.request<PaginaDTO<ClienteOpcionDTO>>(`${this.baseUrl}/catalogos/clientes/buscar?${params.toString()}`);
    }

    crearCliente(cliente: ClienteRequestDTO): Promise<ClienteOpcionDTO> {
        return this.request<ClienteOpcionDTO>(`${this.baseUrl}/clientes`, this.json("POST", cliente));
    }

    obtenerConsumidorFinal(): Promise<ConsumidorFinalDTO> {
        return this.request<ConsumidorFinalDTO>(`${this.baseUrl}/catalogos/consumidor-final`);
    }

    

    obtenerListasPrecio(): Promise<ListaOpcionDTO[]> {
        return this.request<ListaOpcionDTO[]>(`${this.baseUrl}/catalogos/listas-precio`);
    }

    obtenerRubros(): Promise<OpcionDTO[]> {
        return this.request<OpcionDTO[]>(`${this.baseUrl}/catalogos/rubros`);
    }

    buscarArticulos(
        listaPrecioId: number,
        rubroId: number,
        texto: string,
        pagina = 0,
        tamanio = 10
    ): Promise<PaginaDTO<ListaPrecioArticuloDTO>> {
        const params = new URLSearchParams({
            listaPrecioId: String(listaPrecioId),
            rubroId: String(rubroId),
            texto,
            page: String(pagina),
            size: String(tamanio)
        });
        return this.request<PaginaDTO<ListaPrecioArticuloDTO>>(
            `${this.baseUrl}/catalogos/articulos/buscar?${params.toString()}`);
    }

    obtenerPrecios(listaPrecioId: number, articuloIds: number[]): Promise<ListaPrecioArticuloDTO[]> {
        const params = new URLSearchParams({
            listaPrecioId: String(listaPrecioId),
            articuloIds: articuloIds.join(",")
        });
        return this.request<ListaPrecioArticuloDTO[]>(`${this.baseUrl}/catalogos/precios?${params.toString()}`);
    }

    

    obtenerTiposComprobante(condicionIvaId: number): Promise<OpcionesTipoDTO> {
        return this.request<OpcionesTipoDTO>(
            `${this.baseUrl}/catalogos/tipos-comprobante?condicionIvaId=${condicionIvaId}`);
    }

    obtenerCondicionesIva(): Promise<OpcionDTO[]> {
        return this.request<OpcionDTO[]>(`${this.baseUrl}/catalogos/condiciones-iva`);
    }

    obtenerPuntosVenta(): Promise<OpcionDTO[]> {
        return this.request<OpcionDTO[]>(`${this.baseUrl}/catalogos/puntos-venta`);
    }

    obtenerTiposMoneda(): Promise<OpcionDTO[]> {
        return this.request<OpcionDTO[]>(`${this.baseUrl}/catalogos/tipos-moneda`);
    }
}