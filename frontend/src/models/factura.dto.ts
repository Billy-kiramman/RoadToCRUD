export interface FacturaDetalleRequestDTO {
    articuloId: number;
    cantidad: number;
}

export interface FacturaRequestDTO {
    clienteId: number;
    condicionIvaId: number;
    puntoVentaId: number;
    tipoMonedaId: number;
    observaciones?: string;
    detalles: FacturaDetalleRequestDTO[];
}

export interface FacturaEstadoRequestDTO {
    estado: string;
    observaciones?: string;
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


export interface OpcionDTO {
    id: number;
    descripcion: string;
}

export interface ArticuloOpcionDTO {
    id: number;
    codigo: string;
    denominacion: string;
    precioVenta: number;
}


export interface ErrorResponseDTO {
    status: number;
    message: string;
    errores?: Record<string, string>;
}