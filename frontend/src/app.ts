import { ApiError, FacturaService } from "./service/FacturaService.js";

import type {
    ArticuloOpcionDTO,
    FacturaDetalleRequestDTO,
    FacturaFiltrosDTO,
    FacturaReporteDTO,
    FacturaRequestDTO,
    OpcionDTO
} from "./models/factura.dto.js";

const IVA = 0.21; 
const service = new FacturaService();
const formatoNumero = new Intl.NumberFormat("es-AR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
});

interface Renglon {
    articuloId: number | null;
    cantidad: number;
}


let renglones: Renglon[] = [];
let articulos: ArticuloOpcionDTO[] = [];
let ultimaBusqueda = 0;
let facturaResaltadaId: number | null = null;

// Variables para paginación puestas por ANDRES
const TAMANO_PAGINA = 5;
let todasLasFacturas: FacturaReporteDTO[] = [];
let paginaActual = 1;

const paginador = el<HTMLElement>("paginador");


function el<T extends HTMLElement>(id: string): T {
    const elemento = document.getElementById(id);
    if (!elemento) {
        throw new Error(`No existe el elemento con id "${id}" en el HTML`);
    }
    return elemento as T;
}

const formFiltros = el<HTMLFormElement>("formFiltros");
const inFechaDesde = el<HTMLInputElement>("fechaDesde");
const inFechaHasta = el<HTMLInputElement>("fechaHasta");
const selEstado = el<HTMLSelectElement>("estado");
const inMontoMinimo = el<HTMLInputElement>("montoMinimo");

const formFactura = el<HTMLFormElement>("formFactura");
const selCliente = el<HTMLSelectElement>("clienteId");
const selCondicionIva = el<HTMLSelectElement>("condicionIvaId");
const selPuntoVenta = el<HTMLSelectElement>("puntoVentaId");
const selTipoMoneda = el<HTMLSelectElement>("tipoMonedaId");
const inObservaciones = el<HTMLInputElement>("observaciones");
const spanNeto = el<HTMLSpanElement>("totalNeto");
const spanIva = el<HTMLSpanElement>("totalIva");
const spanTotal = el<HTMLElement>("totalGeneral");
const btnGuardar = el<HTMLButtonElement>("btnGuardarFactura");

const tbodyItems = el<HTMLTableSectionElement>("tablaItems");
const tbodyFacturas = el<HTMLTableSectionElement>("tablaFacturas");
const resumen = el<HTMLElement>("resumenListado");
const divMensajes = el<HTMLDivElement>("mensajes");


let temporizadorMensaje: number | undefined;

function limpiarMensaje(): void {
    window.clearTimeout(temporizadorMensaje);
    divMensajes.textContent = "";
    divMensajes.className = "";
}

function mostrarMensaje(texto: string, tipo: "ok" | "error"): void {
    window.clearTimeout(temporizadorMensaje);
    divMensajes.textContent = texto;
    divMensajes.className = tipo;
    if (tipo === "ok") {
        temporizadorMensaje = window.setTimeout(limpiarMensaje, 6000);
    }
}

function mensajeDeError(error: unknown): string {
    if (error instanceof ApiError && error.errores) {
        return `${error.message}: ${Object.values(error.errores).join(". ")}`;
    }
    return error instanceof Error ? error.message : "Error desconocido";
}


function celda(texto: string): HTMLTableCellElement {
    const td = document.createElement("td");
    td.textContent = texto; 
    return td;
}

function celdaEstado(estado: string): HTMLTableCellElement {
    const td = document.createElement("td");
    const badge = document.createElement("span");
    badge.className = `badge ${estado.toLowerCase()}`;
    badge.textContent = estado;
    td.appendChild(badge);
    return td;
}

function autoseleccionarUnica(select: HTMLSelectElement): void {
    
    if (select.options.length === 2) select.selectedIndex = 1;
}

function llenarSelect(select: HTMLSelectElement, opciones: OpcionDTO[], placeholder: string): void {
    select.replaceChildren(new Option(placeholder, ""));
    opciones.forEach((o) => select.add(new Option(o.descripcion, String(o.id))));
    autoseleccionarUnica(select);
}


function textoArticulo(a: ArticuloOpcionDTO): string {
    return `${a.codigo} - ${a.denominacion} ($ ${formatoNumero.format(a.precioVenta)})`;
}

function netoRenglon(r: Renglon): number {
    const articulo = articulos.find((a) => a.id === r.articuloId);
    return articulo ? articulo.precioVenta * (r.cantidad || 0) : 0;
}

function actualizarTotales(): void {
    const neto = renglones.reduce((acc, r) => acc + netoRenglon(r), 0);
    spanNeto.textContent = formatoNumero.format(neto);
    spanIva.textContent = formatoNumero.format(neto * IVA);
    spanTotal.textContent = formatoNumero.format(neto * (1 + IVA));
}

function renderRenglones(): void {
    tbodyItems.replaceChildren();

    if (renglones.length === 0) {
        const tr = document.createElement("tr");
        const td = celda("Todavía no agregaste artículos. Usá el botón “+ Agregar artículo”.");
        td.colSpan = 4;
        tr.appendChild(td);
        tbodyItems.appendChild(tr);
        actualizarTotales();
        return;
    }

    renglones.forEach((renglon) => {
        const tr = document.createElement("tr");

        const select = document.createElement("select");
        select.required = true;
        select.append(new Option("Seleccioná un artículo", ""));
        articulos.forEach((a) => select.append(new Option(textoArticulo(a), String(a.id))));
        select.value = renglon.articuloId === null ? "" : String(renglon.articuloId);

        const inCantidad = document.createElement("input");
        inCantidad.type = "number";
        inCantidad.min = "1";
        inCantidad.step = "1";
        inCantidad.required = true;
        inCantidad.value = String(renglon.cantidad);

        const tdSubtotal = celda("");
        tdSubtotal.classList.add("num");
        const pintarSubtotal = (): void => {
            tdSubtotal.textContent = formatoNumero.format(netoRenglon(renglon));
        };
        pintarSubtotal();

        
        select.addEventListener("change", () => {
            renglon.articuloId = select.value === "" ? null : Number(select.value);
            pintarSubtotal();
            actualizarTotales();
        });
        inCantidad.addEventListener("input", () => {
            renglon.cantidad = Number(inCantidad.value);
            pintarSubtotal();
            actualizarTotales();
        });

        const btnQuitar = document.createElement("button");
        btnQuitar.type = "button";
        btnQuitar.className = "secundario";
        btnQuitar.textContent = "Quitar";
        btnQuitar.addEventListener("click", () => {
            renglones.splice(renglones.indexOf(renglon), 1);
            renderRenglones();
        });

        const tdArticulo = document.createElement("td");
        tdArticulo.appendChild(select);
        const tdCantidad = document.createElement("td");
        tdCantidad.appendChild(inCantidad);
        const tdAccion = document.createElement("td");
        tdAccion.appendChild(btnQuitar);

        tr.append(tdArticulo, tdCantidad, tdSubtotal, tdAccion);
        tbodyItems.appendChild(tr);
    });

    actualizarTotales();
}

function agregarRenglon(enfocar = false): void {
    renglones.push({ articuloId: null, cantidad: 1 });
    renderRenglones();
    if (enfocar) {
        tbodyItems.querySelector<HTMLSelectElement>("tr:last-child select")?.focus();
    }
}

el<HTMLButtonElement>("btnAgregarItem").addEventListener("click", () => agregarRenglon(true));


function agruparDetalles(): FacturaDetalleRequestDTO[] {
    const acumulado = new Map<number, number>();
    for (const r of renglones) {
        if (r.articuloId === null) continue;
        acumulado.set(r.articuloId, (acumulado.get(r.articuloId) ?? 0) + r.cantidad);
    }
    return Array.from(acumulado, ([articuloId, cantidad]) => ({ articuloId, cantidad }));
}


function renderFacturas(): void {
    const totalPaginas = Math.max(1, Math.ceil(todasLasFacturas.length / TAMANO_PAGINA));
    paginaActual = Math.min(paginaActual, totalPaginas);
    const inicio = (paginaActual - 1) * TAMANO_PAGINA;
    const lista = todasLasFacturas.slice(inicio, inicio + TAMANO_PAGINA);
    
    tbodyFacturas.replaceChildren();
    renderPaginador(totalPaginas); 

    resumen.textContent = lista.length === 1
        ? "1 comprobante encontrado"
        : `${lista.length} comprobantes encontrados`;

    if (lista.length === 0) {
        const tr = document.createElement("tr");
        const td = celda("No se encontraron facturas con esos filtros");
        td.colSpan = 9;
        tr.appendChild(td);
        tbodyFacturas.appendChild(tr);
        return;
    }

    lista.forEach((factura) => {
        const tr = document.createElement("tr");
        const anulada = factura.estado === "ANULADA";
        if (anulada) tr.classList.add("anulada");
        if (factura.id === facturaResaltadaId) tr.classList.add("nueva");

        const tdTotal = celda(formatoNumero.format(factura.importeTotal));
        tdTotal.classList.add("num");
        const tdItems = celda(String(factura.cantidadItems));
        tdItems.classList.add("num");

        tr.append(
            celda(String(factura.numeroFactura)),
            celda(factura.fechaEmision),
            celda(factura.clienteDenominacion),
            celda(factura.condicionIva),
            celda(factura.puntoVentaDescripcion),
            tdTotal,
            tdItems,
            celdaEstado(factura.estado)
        );

        const btnAnular = document.createElement("button");
        btnAnular.type = "button";
        btnAnular.className = "secundario";
        btnAnular.textContent = "Anular";
        btnAnular.dataset.id = String(factura.id);
        btnAnular.dataset.accion = "anular";
        btnAnular.disabled = anulada;
        btnAnular.title = anulada ? "La factura ya está anulada" : "Deja la factura sin efecto y conserva el registro";

        const btnEliminar = document.createElement("button");
        btnEliminar.type = "button";
        btnEliminar.className = "peligro";
        btnEliminar.textContent = "Eliminar";
        btnEliminar.dataset.id = String(factura.id);
        btnEliminar.dataset.accion = "eliminar";
        btnEliminar.title = "Borra la factura definitivamente";

        const tdAcciones = document.createElement("td");
        const contenedor = document.createElement("div");
        contenedor.className = "acciones";
        contenedor.append(btnAnular, btnEliminar);
        tdAcciones.appendChild(contenedor);
        tr.appendChild(tdAcciones);

        tbodyFacturas.appendChild(tr);
    });

    const nueva = tbodyFacturas.querySelector("tr.nueva");
    if (nueva) {
        nueva.scrollIntoView({ behavior: "smooth", block: "center" });
        facturaResaltadaId = null;
    }
}

function renderPaginador(totalPaginas: number): void {
    paginador.replaceChildren();
    if (totalPaginas <= 1) return;

    const boton = (texto: string, destino: number, deshabilitado: boolean): HTMLButtonElement => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "secundario";
        b.textContent = texto;
        b.disabled = deshabilitado;
        b.addEventListener("click", () => {
            paginaActual = destino;
            renderFacturas();
        });
        return b;
    };

    const info = document.createElement("span");
    info.textContent = `Página ${paginaActual} de ${totalPaginas}`;

    paginador.append(
        boton("« Primera", 1, paginaActual === 1),
        boton("‹ Anterior", paginaActual - 1, paginaActual === 1),
        info,
        boton("Siguiente ›", paginaActual + 1, paginaActual === totalPaginas),
        boton("Última »", totalPaginas, paginaActual === totalPaginas)
    );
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
    if (inFechaDesde.value && inFechaHasta.value && inFechaDesde.value > inFechaHasta.value) {
        mostrarMensaje("La fecha “Desde” no puede ser posterior a “Hasta”", "error");
        return;
    }

    const numero = ++ultimaBusqueda;
    resumen.textContent = "Cargando...";

    try {
        const resultado = await service.obtenerFacturas(leerFiltros());
        if (numero !== ultimaBusqueda) return;
        todasLasFacturas = resultado;
        paginaActual = 1;
        renderFacturas();
    } catch (error) {
        {
            if (numero !== ultimaBusqueda) return;
            resumen.textContent = "No se pudo cargar el listado";
            mostrarMensaje(mensajeDeError(error), "error");
        }
    }
}

formFiltros.addEventListener("submit", (e) => {
    e.preventDefault();
    limpiarMensaje();
    void buscar();
});

[inFechaDesde, inFechaHasta, selEstado].forEach((campo) => {
    campo.addEventListener("change", () => {
        limpiarMensaje();
        void buscar();
    });
});

let temporizadorMonto: number | undefined;
inMontoMinimo.addEventListener("input", () => {
    window.clearTimeout(temporizadorMonto);
    temporizadorMonto = window.setTimeout(() => {
        limpiarMensaje();
        void buscar();
    }, 500);
});

el<HTMLButtonElement>("btnLimpiar").addEventListener("click", () => {
    formFiltros.reset();
    limpiarMensaje();
    void buscar();
});


tbodyFacturas.addEventListener("click", async (e) => {
    const target = e.target;
    if (!(target instanceof HTMLButtonElement)) return;

    const accion = target.dataset.accion;
    const id = Number(target.dataset.id);
    if (!accion || Number.isNaN(id)) return;

    try {
        if (accion === "anular") {
            if (!confirm("¿Anular esta factura?\n\nQuedará registrada con estado ANULADA.")) return;
            target.disabled = true;
            const anulada = await service.actualizarEstado(id, "ANULADA");
            mostrarMensaje(`Factura Nº ${anulada.numeroFactura} anulada correctamente`, "ok");
        } else if (accion === "eliminar") {
            if (!confirm("¿Eliminar esta factura DEFINITIVAMENTE?\n\nEsta acción no se puede deshacer. Si solo querés dejarla sin efecto, usá “Anular”.")) return;
            target.disabled = true;
            await service.eliminarFactura(id);
            mostrarMensaje("Factura eliminada definitivamente", "ok");
        }
        await buscar();
    } catch (error) {
        target.disabled = false;
        mostrarMensaje(mensajeDeError(error), "error");
    }
});


function reiniciarFormularioAlta(): void {
    formFactura.reset();
    [selCliente, selCondicionIva, selPuntoVenta, selTipoMoneda].forEach(autoseleccionarUnica);
    renglones = [];
    agregarRenglon();
}

formFactura.addEventListener("submit", async (e) => {
    e.preventDefault(); 
    limpiarMensaje();

    const detalles = agruparDetalles();
    if (detalles.length === 0) {
        mostrarMensaje("Agregá al menos un artículo a la factura", "error");
        return;
    }

    const request: FacturaRequestDTO = {
        clienteId: Number(selCliente.value),
        condicionIvaId: Number(selCondicionIva.value),
        puntoVentaId: Number(selPuntoVenta.value),
        tipoMonedaId: Number(selTipoMoneda.value),
        observaciones: inObservaciones.value.trim(),
        detalles
    };

    btnGuardar.disabled = true;
    btnGuardar.textContent = "Guardando...";

    try {
        const creada = await service.crearFactura(request);

        reiniciarFormularioAlta();
        formFiltros.reset(); 
        facturaResaltadaId = creada.id;

        mostrarMensaje(
            `Factura Nº ${creada.numeroFactura} creada correctamente (total $ ${formatoNumero.format(creada.importeTotal)})`,
            "ok"
        );
        await buscar();
    } catch (error) {
        mostrarMensaje(mensajeDeError(error), "error");
    } finally {
        btnGuardar.disabled = false;
        btnGuardar.textContent = "Guardar factura";
    }
});


async function iniciar(): Promise<void> {
    void buscar();

    try {
        const [clientes, condiciones, puntos, monedas, listaArticulos] = await Promise.all([
            service.obtenerClientes(),
            service.obtenerCondicionesIva(),
            service.obtenerPuntosVenta(),
            service.obtenerTiposMoneda(),
            service.obtenerArticulos()
        ]);

        llenarSelect(selCliente, clientes, "Seleccioná un cliente");
        llenarSelect(selCondicionIva, condiciones, "Seleccioná condición IVA");
        llenarSelect(selPuntoVenta, puntos, "Seleccioná punto de venta");
        llenarSelect(selTipoMoneda, monedas, "Seleccioná moneda");
        articulos = listaArticulos;
    } catch (error) {
        mostrarMensaje(`No se pudieron cargar los datos del formulario. ${mensajeDeError(error)}`, "error");
    }

    agregarRenglon();
}

void iniciar();