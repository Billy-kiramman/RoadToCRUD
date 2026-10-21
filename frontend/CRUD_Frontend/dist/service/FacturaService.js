export class FacturaService {
    constructor() {
        this.url = "http://localhost:8080/api/facturas";
    }
    async obtenerFacturas(filtros) {
        const params = new URLSearchParams();
        if (filtros?.fechaDesde) {
            params.append("fechaDesde", filtros.fechaDesde);
        }
        if (filtros?.fechaHasta) {
            params.append("fechaHasta", filtros.fechaHasta);
        }
        if (filtros?.estado) {
            params.append("estado", filtros.estado);
        }
        if (filtros?.montoMinimo !== undefined) {
            params.append("montoMinimo", filtros.montoMinimo.toString());
        }
        let urlConsulta = this.url;
        if (params.toString()) {
            urlConsulta =
                `${this.url}/filtradas?${params.toString()}`;
        }
        const response = await fetch(urlConsulta);
        if (!response.ok) {
            throw new Error("Error al obtener facturas");
        }
        return await response.json();
    }
    async crearFactura(factura) {
        const response = await fetch(this.url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(factura)
        });
        if (!response.ok) {
            throw new Error("Error al crear factura");
        }
        return await response.json();
    }
    async actualizarFactura(id, factura) {
        const response = await fetch(`${this.url}/${id}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(factura)
        });
        if (!response.ok) {
            throw new Error("Error al actualizar factura");
        }
        return await response.json();
    }
    async eliminarFactura(id) {
        const response = await fetch(`${this.url}/${id}`, {
            method: "DELETE"
        });
        if (!response.ok) {
            throw new Error("Error al eliminar factura");
        }
    }
}
//# sourceMappingURL=FacturaService.js.map