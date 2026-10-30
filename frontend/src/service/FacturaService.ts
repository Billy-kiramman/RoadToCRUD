import type {
    ArticuloOpcionDTO,
    ErrorResponseDTO,
    FacturaEstadoRequestDTO,
    FacturaFiltrosDTO,
    FacturaReporteDTO,
    FacturaRequestDTO,
    OpcionDTO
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

    private async request<T>(url: string, options?: RequestInit): Promise<T> {
        let response: Response;
        try {
            response = await fetch(url, options);
        } catch {
            throw new ApiError(
                "No se pudo conectar con el servidor. Verificá que el backend esté levantado en http://localhost:8080",
                0
            );
        }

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

    

    async obtenerFacturas(filtros: FacturaFiltrosDTO = {}): Promise<FacturaReporteDTO[]> {
        const params = new URLSearchParams();

        if (filtros.fechaDesde) params.append("fechaDesde", filtros.fechaDesde);
        if (filtros.fechaHasta) params.append("fechaHasta", filtros.fechaHasta);
        if (filtros.estado) params.append("estado", filtros.estado);
        if (filtros.montoMinimo !== undefined) {
            params.append("montoMinimo", filtros.montoMinimo.toString());
        }

        const query = params.toString();
        const urlConsulta = query ? `${this.url}/filtradas?${query}` : this.url;

        return this.request<FacturaReporteDTO[]>(urlConsulta);
    }

    async crearFactura(factura: FacturaRequestDTO): Promise<FacturaReporteDTO> {
        return this.request<FacturaReporteDTO>(this.url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(factura)
        });
    }

    async actualizarEstado(
        id: number,
        estado: string,
        observaciones?: string
    ): Promise<FacturaReporteDTO> {
        const body: FacturaEstadoRequestDTO = { estado, observaciones };
        return this.request<FacturaReporteDTO>(`${this.url}/${id}/estado`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        });
    }

    async eliminarFactura(id: number): Promise<void> {
        return this.request<void>(`${this.url}/${id}`, { method: "DELETE" });
    }

    

    obtenerClientes(): Promise<OpcionDTO[]> {
        return this.request<OpcionDTO[]>(`${this.baseUrl}/catalogos/clientes`);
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

    obtenerArticulos(): Promise<ArticuloOpcionDTO[]> {
        return this.request<ArticuloOpcionDTO[]>(`${this.baseUrl}/catalogos/articulos`);
    }
}