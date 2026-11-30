export interface FacturaDetalleRequestDTO {
    listaPrecioArticuloId: number;
    cantidad: number;
}

export interface FacturaRequestDTO {
    clienteId: number | null;          // null = Consumidor Final
    condicionIvaId: number;
    puntoVentaId: number;
    tipoMonedaId: number;
    listaPrecioId: number;             // tipo de venta de TODA la factura
    tipoComprobante?: number | null;
    observaciones?: string;
    detalles: FacturaDetalleRequestDTO[];
}

export interface FacturaEstadoRequestDTO {
    estado: string;
    observaciones?: string;
}

export interface FacturaReporteDTO {
    id: number;
    numeroFactura: number | null;
    puntoVentaNumero: number;
    fechaEmision: string;
    clienteDenominacion: string;
    condicionIva: string;
    puntoVentaDescripcion: string;
    importeTotal: number;
    cantidadItems: number;
    estado: string;
    cae: string | null;
    caeFechaVencimiento: string | null;
    motivoRechazo: string | null;
    informada: boolean;
}

export interface FacturaFiltrosDTO {
    numero?: number;
    fechaDesde?: string;
    fechaHasta?: string;
    clienteId?: number;
    informada?: boolean;
    estado?: string;
}

export interface PaginaDTO<T> {
    contenido: T[];
    pagina: number;
    tamanio: number;
    totalElementos: number;
    totalPaginas: number;
}

export interface ItemEdicionDTO {
    listaPrecioArticuloId: number;
    articuloId: number;
    codigo: string;
    denominacion: string;
    precioUnitario: number;        // precio neto
    cantidad: number;
}

export interface FacturaEdicionDTO {
    id: number;
    numero: number | null;
    puntoVentaNumero: number;
    estado: string;
    informada: boolean;
    clienteId: number | null;
    clienteDenominacion: string;
    condicionIvaId: number;
    puntoVentaId: number;
    tipoMonedaId: number;
    listaPrecioId: number | null;
    tipoComprobante: number | null;
    observaciones: string | null;
    detalles: ItemEdicionDTO[];
}

export interface OpcionDTO {
    id: number;
    descripcion: string;
}

export interface ClienteOpcionDTO {
    id: number;
    denominacion: string;
    cuitCuil: string;
    listaPrecioId: number | null;
    condicionIvaId: number | null;
}

// Un artículo en el contexto comercial de una lista (ListaPrecioArticulo)
export interface ListaPrecioArticuloDTO {
    id: number;                    // id del ListaPrecioArticulo
    listaPrecioId: number;
    articuloId: number;
    codigo: string;
    denominacion: string;
    rubro: string;
    precioVenta: number;           // precio NETO de esa lista
}

export interface TipoComprobanteDTO {
    codigo: number;
    letra: string;
    descripcion: string;
}

export interface OpcionesTipoDTO {
    elegible: boolean;
    sugerido: number;
    opciones: TipoComprobanteDTO[];
}

export interface ListaOpcionDTO {
    id: number;
    descripcion: string;
    tipo: string | null;
    descuento: number;
}

export interface ConsumidorFinalDTO {
    condicionIvaId: number | null;
}

export interface ClienteRequestDTO {
    denominacion: string;
    cuitCuil: string;
    condicionIvaId: number;
    email: string;
    telefono?: string;
    celular?: string;
    calle: string;
    numeroCalle: string;
}

export interface ErrorResponseDTO {
    status: number;
    message: string;
    errores?: Record<string, string>;
}