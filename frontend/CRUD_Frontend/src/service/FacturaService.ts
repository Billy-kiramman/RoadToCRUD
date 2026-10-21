import type {
    FacturaRequestDTO,
    FacturaReporteDTO,
    FacturaFiltrosDTO
} from "../models/factura.dto.js";

export class FacturaService {

    private readonly url = "http://localhost:8080/api/facturas";

    private async request<T>(url: string, options?: RequestInit): Promise<T> {
        const response = await fetch(url, options);
        const texto = await response.text();

        if (!response.ok) {
            throw new Error(this.extraerMensaje(texto, response.status));
        }

        
        if (!texto) {
            return undefined as T;
        }

        return JSON.parse(texto) as T;
    }

    private extraerMensaje(texto: string, status: number): string {
        try {
            const json = JSON.parse(texto);
            return json.message ?? json.error ?? `Error ${status}`;
        } catch {
            return texto || `Error ${status}`;
        }
    }

    async obtenerFacturas(filtros?: FacturaFiltrosDTO): Promise<FacturaReporteDTO[]> {
        const params = new URLSearchParams();

        if (filtros?.fechaDesde) params.append("fechaDesde", filtros.fechaDesde);
        if (filtros?.fechaHasta) params.append("fechaHasta", filtros.fechaHasta);
        if (filtros?.estado) params.append("estado", filtros.estado);
        if (filtros?.montoMinimo !== undefined) {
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
        _observaciones?: string
    ): Promise<void> {
        if (estado !== "ANULADA") {
            throw new Error(`El backend solo permite cambiar el estado a ANULADA (se pidió ${estado})`);
        }
        return this.request<void>(`${this.url}/${id}/anular`, {
            method: "PUT"
        });
    }

    async eliminarFactura(id: number): Promise<void> {
        return this.request<void>(`${this.url}/${id}`, {
            method: "DELETE"
        });
    }
}