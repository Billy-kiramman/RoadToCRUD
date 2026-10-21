import { FacturaService } from "./service/FacturaService.js";

import type {
    FacturaReporteDTO,
    FacturaRequestDTO,
    FacturaDetalleRequestDTO,
    FacturaFiltrosDTO
} from "./models/factura.dto.js";

const service = new FacturaService();


let detalles: FacturaDetalleRequestDTO[] = [];
let ultimaBusqueda = 0; // para ignorar respuestas viejas


function el<T extends HTMLElement>(id: string): T {
    const elemento = document.getElementById(id);
    if (!elemento) {
        throw new Error(`No existe el elemento con id "${id}" en el HTML`);
    }
    return elemento as T;
}

const inFechaDesde = el<HTMLInputElement>("fechaDesde");
const inFechaHasta = el<HTMLInputElement>("fechaHasta");
const selEstado = el<HTMLSelectElement>("estado");
const inMontoMinimo = el<HTMLInputElement>("montoMinimo");

const inClienteId = el<HTMLInputElement>("clienteId");
const inCondicionIvaId = el<HTMLInputElement>("condicionIvaId");
const inPuntoVentaId = el<HTMLInputElement>("puntoVentaId");
const inTipoMonedaId = el<HTMLInputElement>("tipoMonedaId");
const inObservaciones = el<HTMLInputElement>("observaciones");

const tbodyItems = el<HTMLTableSectionElement>("tablaItems");
const tbodyFacturas = el<HTMLTableSectionElement>("tablaFacturas");
const divMensajes = el<HTMLDivElement>("mensajes");
const btnGuardar = el<HTMLButtonElement>("btnGuardarFactura");


function mostrarMensaje(texto: string, tipo: "ok" | "error"): void {
    divMensajes.textContent = texto;
    divMensajes.className = tipo;
}

function limpiarMensaje(): void {
    divMensajes.textContent = "";
    divMensajes.className = "";
}

function mensajeDeError(error: unknown): string {
    return error instanceof Error ? error.message : "Error desconocido";
}

function celda(texto: string): HTMLTableCellElement {
    const td = document.createElement("td");
    td.textContent = texto; // textContent evita XSS
    return td;
}


function renderItems(): void {
    tbodyItems.replaceChildren();

    detalles.forEach((detalle, indice) => {
        const tr = document.createElement("tr");

        const tdArticulo = document.createElement("td");
        const inArticulo = document.createElement("input");
        inArticulo.type = "number";
        inArticulo.min = "1";
        inArticulo.value = detalle.articuloId > 0 ? String(detalle.articuloId) : "";
        inArticulo.addEventListener("input", () => {
            detalles[indice].articuloId = Number(inArticulo.value);
        });
        tdArticulo.appendChild(inArticulo);

        const tdCantidad = document.createElement("td");
        const inCantidad = document.createElement("input");
        inCantidad.type = "number";
        inCantidad.min = "1";
        inCantidad.value = String(detalle.cantidad);
        inCantidad.addEventListener("input", () => {
            detalles[indice].cantidad = Number(inCantidad.value);
        });
        tdCantidad.appendChild(inCantidad);

        const tdAccion = document.createElement("td");
        const btnQuitar = document.createElement("button");
        btnQuitar.type = "button";
        btnQuitar.textContent = "Quitar";
        btnQuitar.dataset.indice = String(indice);
        btnQuitar.classList.add("btn-quitar");
        tdAccion.appendChild(btnQuitar);

        tr.append(tdArticulo, tdCantidad, tdAccion);
        tbodyItems.appendChild(tr);
    });
}

tbodyItems.addEventListener("click", (e) => {
    const target = e.target as HTMLElement;
    if (!target.classList.contains("btn-quitar")) return;

    detalles.splice(Number(target.dataset.indice), 1);
    renderItems();
});

el<HTMLButtonElement>("btnAgregarItem").addEventListener("click", () => {
    detalles.push({ articuloId: 0, cantidad: 1 });
    renderItems();
});


function renderFacturas(lista: FacturaReporteDTO[]): void {
    tbodyFacturas.replaceChildren();

    if (lista.length === 0) {
        const tr = document.createElement("tr");
        const td = celda("No se encontraron facturas");
        td.colSpan = 9;
        tr.appendChild(td);
        tbodyFacturas.appendChild(tr);
        return;
    }

    lista.forEach((factura) => {
        const tr = document.createElement("tr");
        const anulada = factura.estado === "ANULADA";
        if (anulada) tr.classList.add("anulada");

        tr.append(
            celda(String(factura.numeroFactura)),
            celda(factura.fechaEmision),
            celda(factura.clienteDenominacion ?? ""),
            celda(factura.condicionIva),
            celda(factura.puntoVentaDescripcion),
            celda(factura.importeTotal.toFixed(2)),
            celda(String(factura.cantidadItems)),
            celda(factura.estado)
        );

        const tdAcciones = document.createElement("td");

        const btnAnular = document.createElement("button");
        btnAnular.type = "button";
        btnAnular.textContent = "Anular";
        btnAnular.dataset.id = String(factura.id);
        btnAnular.dataset.accion = "anular";
        btnAnular.disabled = anulada;

        const btnEliminar = document.createElement("button");
        btnEliminar.type = "button";
        btnEliminar.textContent = "Eliminar";
        btnEliminar.dataset.id = String(factura.id);
        btnEliminar.dataset.accion = "eliminar";

        tdAcciones.append(btnAnular, btnEliminar);
        tr.appendChild(tdAcciones);

        tbodyFacturas.appendChild(tr);
    });
}


function leerFiltros(): FacturaFiltrosDTO {
    const filtros: FacturaFiltrosDTO = {};

    if (inFechaDesde.value) filtros.fechaDesde = inFechaDesde.value;
    if (inFechaHasta.value) filtros.fechaHasta = inFechaHasta.value;
    if (selEstado.value) filtros.estado = selEstado.value;
    if (inMontoMinimo.value !== "") filtros.montoMinimo = Number(inMontoMinimo.value);

    return filtros;
}

async function buscar(): Promise<void> {
    const numero = ++ultimaBusqueda;
    try {
        const facturas = await service.obtenerFacturas(leerFiltros());
        if (numero !== ultimaBusqueda) return; // llegó una búsqueda más nueva
        renderFacturas(facturas);
    } catch (error) {
        if (numero !== ultimaBusqueda) return;
        mostrarMensaje(mensajeDeError(error), "error");
    }
}


[inFechaDesde, inFechaHasta, selEstado].forEach((campo) => {
    campo.addEventListener("change", () => {
        limpiarMensaje();
        buscar();
    });
});


let temporizadorMonto: number | undefined;
inMontoMinimo.addEventListener("input", () => {
    window.clearTimeout(temporizadorMonto);
    temporizadorMonto = window.setTimeout(() => {
        limpiarMensaje();
        buscar();
    }, 500);
});

el<HTMLButtonElement>("btnBuscar").addEventListener("click", () => {
    limpiarMensaje();
    buscar();
});

el<HTMLButtonElement>("btnLimpiar").addEventListener("click", () => {
    inFechaDesde.value = "";
    inFechaHasta.value = "";
    selEstado.value = "";
    inMontoMinimo.value = "";
    limpiarMensaje();
    buscar();
});


tbodyFacturas.addEventListener("click", async (e) => {
    const target = e.target as HTMLElement;
    if (!(target instanceof HTMLButtonElement)) return;

    const accion = target.dataset.accion;
    const id = Number(target.dataset.id);
    if (!accion || isNaN(id)) return;

    try {
        if (accion === "anular") {
            if (!confirm("¿Seguro que querés anular esta factura?")) return;
            target.disabled = true;
            await service.actualizarEstado(id, "ANULADA");
            mostrarMensaje("Factura anulada correctamente", "ok");
        } else if (accion === "eliminar") {
            if (!confirm("¿Seguro que querés eliminar esta factura?")) return;
            target.disabled = true;
            await service.eliminarFactura(id);
            mostrarMensaje("Factura eliminada correctamente", "ok");
        }
        await buscar(); // el listado se actualiza al instante
    } catch (error) {
        target.disabled = false;
        mostrarMensaje(mensajeDeError(error), "error");
    }
});


function limpiarFormularioAlta(): void {
    inClienteId.value = "";
    inCondicionIvaId.value = "";
    inPuntoVentaId.value = "";
    inTipoMonedaId.value = "";
    inObservaciones.value = "";
    detalles = [];
    renderItems();
}

btnGuardar.addEventListener("click", async () => {
    if (detalles.length === 0) {
        mostrarMensaje("La factura debe tener al menos un renglón", "error");
        return;
    }

    const renglonInvalido = detalles.some(
        (d) => !(d.articuloId > 0) || !(d.cantidad > 0)
    );
    if (renglonInvalido) {
        mostrarMensaje("Cada renglón necesita un artículo y una cantidad mayores a 0", "error");
        return;
    }

    if (!inCondicionIvaId.value || !inPuntoVentaId.value || !inTipoMonedaId.value) {
        mostrarMensaje("Completá condición IVA, punto de venta y tipo de moneda", "error");
        return;
    }

    const request: FacturaRequestDTO = {
        clienteId: inClienteId.value ? Number(inClienteId.value) : null,
        condicionIvaId: Number(inCondicionIvaId.value),
        puntoVentaId: Number(inPuntoVentaId.value),
        tipoMonedaId: Number(inTipoMonedaId.value),
        observaciones: inObservaciones.value,
        detalles: detalles
    };

    btnGuardar.disabled = true;
    try {
        await service.crearFactura(request);
        limpiarFormularioAlta();
        mostrarMensaje("Factura creada correctamente", "ok");
        await buscar(); // aparece en el listado al instante
    } catch (error) {
        mostrarMensaje(mensajeDeError(error), "error");
    } finally {
        btnGuardar.disabled = false;
    }
});


buscar();// prueba github
