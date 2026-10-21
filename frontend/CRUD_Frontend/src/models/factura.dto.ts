export interface FacturaDetalleRequestDTO {
    articuloId: number;
    cantidad: number;
}

export interface FacturaRequestDTO {
    clienteId: number | null;
    condicionIvaId: number;
    puntoVentaId: number;
    tipoMonedaId: number;
    observaciones: string;
    detalles: FacturaDetalleRequestDTO[];
}

export interface FacturaReporteDTO {
    id: number;
    numeroFactura: number;
    fechaEmision: string;
    clienteDenominacion: string;
    condicionIva: string;
    puntoVentaDescripcion: string;
    importeTotal: number;
    cantidadItems: number;
    estado: string;
}

export interface FacturaFiltrosDTO {
    fechaDesde?: string;
    fechaHasta?: string;
    estado?: string;
    montoMinimo?: number;
}