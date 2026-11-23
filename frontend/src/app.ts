import { ApiError, FacturaService } from "./service/FacturaService.js";
import { SelectorModal, renderPaginador } from "./ui/componentes.js";

import type {
    ArticuloOpcionDTO,
    ClienteOpcionDTO,
    ClienteRequestDTO,
    FacturaEdicionDTO,
    FacturaFiltrosDTO,
    FacturaReporteDTO,
    FacturaRequestDTO,
    OpcionDTO,
    PaginaDTO
} from "./models/factura.dto.js";

const IVA = 0.21;
const TAMANIO_PAGINA = 10;
const service = new FacturaService();
const formatoNumero = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

interface Renglon {
    listaPrecioArticuloId: number;   // what the backend receives
    articuloId: number;              // to look up the price in another list
    codigo: string;
    denominacion: string;
    listaPrecioId: number;           // for the discount
    precioVenta: number;
    cantidad: number;
}

interface Elegido {
    id: number;
    texto: string;
    condicionIvaId?: number | null;
}

let renglones: Renglon[] = [];
let facturaEditandoId: number | null = null;
let facturaResaltadaId: number | null = null;
let clienteForm: Elegido | null = null;
let clienteFiltro: Elegido | null = null;
let consumidorFinal: Elegido | null = null;
let destinoCliente: "filtro" | "form" = "form";
let ultimaBusqueda = 0;

function el<T extends HTMLElement>(id: string): T {
    const elemento = document.getElementById(id);
    if (!elemento) throw new Error(`No existe el elemento con id "${id}" en el HTML`);
    return elemento as T;
}

// ---------- Referencias al DOM ----------
const formFiltros = el<HTMLFormElement>("formFiltros");
const inNumero = el<HTMLInputElement>("numero");
const inFechaDesde = el<HTMLInputElement>("fechaDesde");
const inFechaHasta = el<HTMLInputElement>("fechaHasta");
const inClienteFiltro = el<HTMLInputElement>("clienteFiltro");
const selInformada = el<HTMLSelectElement>("informada");
const selEstado = el<HTMLSelectElement>("estado");

const seccionFactura = el<HTMLElement>("seccionFactura");
const tituloFactura = el<HTMLElement>("tituloFactura");
const formFactura = el<HTMLFormElement>("formFactura");
const inClienteForm = el<HTMLInputElement>("clienteForm");
const selCondicionIva = el<HTMLSelectElement>("condicionIvaId");
const selListaPrecio = el<HTMLSelectElement>("listaPrecioId");
const selPuntoVenta = el<HTMLSelectElement>("puntoVentaId");
const selTipoMoneda = el<HTMLSelectElement>("tipoMonedaId");
const inObservaciones = el<HTMLInputElement>("observaciones");
const infoTipo = el<HTMLElement>("infoTipo");
const spanNeto = el<HTMLSpanElement>("totalNeto");
const spanIva = el<HTMLSpanElement>("totalIva");
const spanTotal = el<HTMLElement>("totalGeneral");
const spanSubtotal = el<HTMLSpanElement>("totalSubtotal");
const spanDescuento = el<HTMLSpanElement>("totalDescuento");
const etiquetaDescuento = el<HTMLElement>("etiquetaDescuento");
const btnGuardar = el<HTMLButtonElement>("btnGuardarFactura");

const selListaModal = el<HTMLSelectElement>("listaModal");
const selRubroModal = el<HTMLSelectElement>("rubroModal");
const contadorModal = el<HTMLElement>("contadorModal");

const tbodyItems = el<HTMLTableSectionElement>("tablaItems");
const tbodyFacturas = el<HTMLTableSectionElement>("tablaFacturas");
const navPaginador = el<HTMLElement>("paginador");
const resumen = el<HTMLElement>("resumenListado");
const divMensajes = el<HTMLDivElement>("mensajes");
const selTipoComprobante = el<HTMLSelectElement>("tipoComprobante");
const campoTipo = el<HTMLElement>("campoTipo");
const dlgCliente = el<HTMLDialogElement>("dlgCliente");
const btnNuevoCliente = el<HTMLButtonElement>("btnNuevoCliente");

const descuentoPorLista = new Map<number, number>();
const nombrePorLista = new Map<number, string>();

// ---------- Mensajes ----------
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
    divMensajes.scrollIntoView({ behavior: "smooth", block: "nearest" });
    if (tipo === "ok") temporizadorMensaje = window.setTimeout(limpiarMensaje, 7000);
}

function mensajeDeError(error: unknown): string {
    if (error instanceof ApiError && error.errores) {
        return `${error.message}: ${Object.values(error.errores).join(". ")}`;
    }
    return error instanceof Error ? error.message : "Error desconocido";
}

// ---------- Utilidades de DOM ----------
function celda(texto: string): HTMLTableCellElement {
    const td = document.createElement("td");
    td.textContent = texto;
    return td;
}

function badge(texto: string, clase: string, titulo = ""): HTMLSpanElement {
    const span = document.createElement("span");
    span.className = `badge ${clase}`;
    span.textContent = texto;
    if (titulo) span.title = titulo;
    return span;
}

function formatearNumero(f: FacturaReporteDTO): string {
    if (f.numeroFactura === null) return "Sin número";
    return `${String(f.puntoVentaNumero).padStart(4, "0")}-${String(f.numeroFactura).padStart(8, "0")}`;
}

function autoseleccionarUnica(select: HTMLSelectElement): void {
    if (select.options.length === 2) select.selectedIndex = 1;
}

function llenarSelect(select: HTMLSelectElement, opciones: OpcionDTO[], placeholder: string): void {
    select.replaceChildren(new Option(placeholder, ""));
    opciones.forEach((o) => select.add(new Option(o.descripcion, String(o.id))));
    autoseleccionarUnica(select);
}

// ---------- Selectores modales ----------
const selectorClientes = new SelectorModal<ClienteOpcionDTO>({
    dialog: el<HTMLDialogElement>("dlgCliente"),
    formBusqueda: el<HTMLFormElement>("formBuscarCliente"),
    inputTexto: el<HTMLInputElement>("textoCliente"),
    tbody: el<HTMLTableSectionElement>("tablaClientes"),
    paginador: el<HTMLElement>("paginadorClientes"),
    columnas: 3,
    buscar: (texto, pagina) => service.buscarClientes(texto, pagina),
    celdas: (c) => [c.denominacion, c.cuitCuil],
    alElegir: (c) => {
        const elegido: Elegido = {
            id: c.id,
            texto: `${c.denominacion} (${c.cuitCuil})`,
            condicionIvaId: c.condicionIvaId
        };
        if (destinoCliente === "filtro") {
            clienteFiltro = elegido;
            inClienteFiltro.value = elegido.texto;
            limpiarMensaje();
            void buscar(0);
        } else {
            void aplicarCliente(elegido);
        }
    }
});

const selectorArticulos = new SelectorModal<ArticuloOpcionDTO>({
    dialog: el<HTMLDialogElement>("dlgArticulo"),
    formBusqueda: el<HTMLFormElement>("formBuscarArticulo"),
    inputTexto: el<HTMLInputElement>("textoArticulo"),
    tbody: el<HTMLTableSectionElement>("tablaArticulos"),
    paginador: el<HTMLElement>("paginadorArticulos"),
    columnas: 5,
    cerrarAlElegir: false,
    textoBoton: "Agregar",
    buscar: (texto, pagina) =>
        service.buscarArticulos(Number(selListaPrecio.value), Number(selRubroModal.value), texto, pagina),
    celdas: (a) => {
        if (a.precioVenta === null) return [a.codigo, a.denominacion, a.rubro, "Sin precio"];
        const pct = descuentoPorLista.get(Number(selListaPrecio.value)) ?? 0;
        const precio = `$ ${formatoNumero.format(a.precioVenta)}`;
        const final = pct > 0
            ? `${precio} → $ ${formatoNumero.format(a.precioVenta * (1 - pct / 100))}`
            : precio;
        return [a.codigo, a.denominacion, a.rubro, final];
    },
    habilitado: (a) => a.precioVenta !== null,
    tituloDeshabilitado: "Este artículo no tiene precio vigente en la lista elegida",
    alElegir: (a) => agregarArticulo(a)
});

el<HTMLButtonElement>("btnClienteFiltro").addEventListener("click", () => {
    destinoCliente = "filtro";
    btnNuevoCliente.hidden = true;
    selectorClientes.abrir();
});
el<HTMLButtonElement>("btnQuitarClienteFiltro").addEventListener("click", () => {
    clienteFiltro = null;
    inClienteFiltro.value = "";
    void buscar(0);
});

el<HTMLButtonElement>("btnClienteForm").addEventListener("click", () => {
    destinoCliente = "form";
    btnNuevoCliente.hidden = false;
    selectorClientes.abrir();
});

function actualizarContadorModal(): void {
    const unidades = renglones.reduce((acc, r) => acc + (r.cantidad || 0), 0);
    contadorModal.textContent = renglones.length === 0
        ? "Todavía no agregaste artículos a la factura."
        : `En la factura: ${renglones.length} renglón${renglones.length === 1 ? "" : "es"} · ${unidades} unidades.`;
}

function abrirModalArticulos(): void {
    if (!selListaPrecio.value) {
        mostrarMensaje("Elegí primero el tipo de venta", "error");
        return;
    }
    selListaModal.replaceChildren(
        ...Array.from(selListaPrecio.options)
            .filter((o) => o.value !== "")
            .map((o) => new Option(o.text, o.value))
    );
    selListaModal.value = selListaPrecio.value;
    selRubroModal.value = "0";

    actualizarContadorModal();
    selectorArticulos.abrir();
}

selRubroModal.addEventListener("change", () => selectorArticulos.recargar());
selListaModal.addEventListener("change", () => {
    selListaPrecio.value = selListaModal.value;
    selectorArticulos.recargar();
});

el<HTMLButtonElement>("btnAgregarItem").addEventListener("click", abrirModalArticulos);

// ---------- Renglones ----------
function agregarArticulo(a: ArticuloOpcionDTO): void {
    if (a.precioVenta === null) return;
    const listaId = Number(selListaPrecio.value);

    const existente = renglones.find((r) => r.listaPrecioArticuloId === a.listaPrecioArticuloId);
    if (existente) {
        existente.cantidad += 1;
    } else {
        renglones.push({
            listaPrecioArticuloId: a.listaPrecioArticuloId,
            articuloId: a.articuloId,
            codigo: a.codigo,
            denominacion: a.denominacion,
            listaPrecioId: listaId,
            precioVenta: a.precioVenta,
            cantidad: 1
        });
    }
    renderRenglones();
    actualizarContadorModal();
}

function descuentoDe(r: Renglon): number {
    return descuentoPorLista.get(r.listaPrecioId) ?? 0;
}

function brutoRenglon(r: Renglon): number {
    return r.precioVenta * (r.cantidad || 0);
}

function netoRenglon(r: Renglon): number {
    const bruto = brutoRenglon(r);
    return bruto - bruto * descuentoDe(r) / 100;
}

function actualizarTotales(): void {
    const subtotal = renglones.reduce((acc, r) => acc + brutoRenglon(r), 0);
    const neto = renglones.reduce((acc, r) => acc + netoRenglon(r), 0);
    const descuento = subtotal - neto;

    etiquetaDescuento.textContent = descuento > 0 ? "Descuento mayorista" : "Descuento";
    spanSubtotal.textContent = formatoNumero.format(subtotal);
    spanDescuento.textContent = formatoNumero.format(descuento);
    spanNeto.textContent = formatoNumero.format(neto);
    spanIva.textContent = formatoNumero.format(neto * IVA);
    spanTotal.textContent = formatoNumero.format(neto * (1 + IVA));
}

function renderRenglones(): void {
    tbodyItems.replaceChildren();

    if (renglones.length === 0) {
        const tr = document.createElement("tr");
        const td = celda("Todavía no agregaste artículos. Usá el botón “+ Agregar artículos”.");
        td.colSpan = 7;
        tr.appendChild(td);
        tbodyItems.appendChild(tr);
        actualizarTotales();
        return;
    }

    renglones.forEach((renglon) => {
        const tr = document.createElement("tr");

        const selLista = document.createElement("select");
        nombrePorLista.forEach((nombre, id) => selLista.add(new Option(nombre, String(id))));
        selLista.value = String(renglon.listaPrecioId);
        selLista.addEventListener("change", () => void cambiarListaRenglon(renglon, Number(selLista.value)));
        const tdLista = document.createElement("td");
        tdLista.appendChild(selLista);

        const inCantidad = document.createElement("input");
        inCantidad.type = "number";
        inCantidad.min = "1";
        inCantidad.step = "1";
        inCantidad.required = true;
        inCantidad.value = String(renglon.cantidad);
        const tdCantidad = document.createElement("td");
        tdCantidad.appendChild(inCantidad);

        const tdPrecio = celda(formatoNumero.format(renglon.precioVenta));
        tdPrecio.classList.add("num");

        const pct = descuentoDe(renglon);
        const tdDto = celda(pct > 0 ? `${pct} %` : "-");
        tdDto.classList.add("num");

        const tdNeto = celda(formatoNumero.format(netoRenglon(renglon)));
        tdNeto.classList.add("num");

        inCantidad.addEventListener("input", () => {
            renglon.cantidad = Number(inCantidad.value);
            tdNeto.textContent = formatoNumero.format(netoRenglon(renglon));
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
        const tdAccion = document.createElement("td");
        tdAccion.appendChild(btnQuitar);

        tr.append(celda(`${renglon.codigo} - ${renglon.denominacion}`), tdLista, tdCantidad,
                  tdPrecio, tdDto, tdNeto, tdAccion);
        tbodyItems.appendChild(tr);
    });

    actualizarTotales();
}

async function cambiarListaRenglon(r: Renglon, nuevaListaId: number): Promise<void> {
    try {
        const precios = await service.obtenerPrecios(nuevaListaId, [r.articuloId]);
        const p = precios.find((x) => x.articuloId === r.articuloId);

        if (!p || p.precioVenta === null) {
            mostrarMensaje(
                `“${r.denominacion}” no tiene precio vigente en ${nombrePorLista.get(nuevaListaId) ?? "esa lista"}`,
                "error");
            renderRenglones();
            return;
        }

        const otro = renglones.find((x) =>
            x !== r && x.listaPrecioArticuloId === p.listaPrecioArticuloId);
        if (otro) {
            otro.cantidad += r.cantidad;
            renglones.splice(renglones.indexOf(r), 1);
        } else {
            r.listaPrecioArticuloId = p.listaPrecioArticuloId;
            r.listaPrecioId = nuevaListaId;
            r.precioVenta = p.precioVenta;
        }
        renderRenglones();
    } catch (error) {
        mostrarMensaje(mensajeDeError(error), "error");
        renderRenglones();
    }
}

async function aplicarListaATodos(listaId: number): Promise<void> {
    if (renglones.length === 0 || !listaId) return;
    try {
        const ids = Array.from(new Set(renglones.map((r) => r.articuloId)));
        const precios = await service.obtenerPrecios(listaId, ids);

        const porArticulo = new Map<number, { listaPrecioArticuloId: number; precioVenta: number }>();
        precios.forEach((p) => {
            if (p.precioVenta !== null) {
                porArticulo.set(p.articuloId, {
                    listaPrecioArticuloId: p.listaPrecioArticuloId,
                    precioVenta: p.precioVenta
                });
            }
        });

        const sinPrecio: string[] = [];
        const resultado: Renglon[] = [];
        for (const r of renglones) {
            const nuevo = porArticulo.get(r.articuloId);
            if (nuevo === undefined) {
                sinPrecio.push(r.denominacion);
                resultado.push(r);
                continue;
            }
            const existente = resultado.find((x) => x.listaPrecioArticuloId === nuevo.listaPrecioArticuloId);
            if (existente) {
                existente.cantidad += r.cantidad;
                continue;
            }
            r.listaPrecioArticuloId = nuevo.listaPrecioArticuloId;
            r.listaPrecioId = listaId;
            r.precioVenta = nuevo.precioVenta;
            resultado.push(r);
        }
        renglones = resultado;
        renderRenglones();

        if (sinPrecio.length > 0) {
            mostrarMensaje(
                `Sin precio en ${nombrePorLista.get(listaId) ?? "esa lista"}, se mantuvieron como estaban: ${sinPrecio.join(", ")}`,
                "error");
        }
    } catch (error) {
        mostrarMensaje(mensajeDeError(error), "error");
    }
}

el<HTMLButtonElement>("btnAplicarLista").addEventListener("click", () =>
    void aplicarListaATodos(Number(selListaPrecio.value)));

// ---------- Cliente y tipo de comprobante ----------
async function aplicarCliente(c: Elegido): Promise<void> {
    clienteForm = c;
    inClienteForm.value = c.texto;

    if (c.condicionIvaId) selCondicionIva.value = String(c.condicionIvaId);
    await actualizarTipoComprobante();
}

// Muestra la clase de factura que corresponde y, en modo de prueba, deja elegir entre varias
async function actualizarTipoComprobante(preferido: number | null = null): Promise<void> {
    infoTipo.className = "info-tipo";
    campoTipo.hidden = true;
    selTipoComprobante.replaceChildren();

    if (!selCondicionIva.value) {
        infoTipo.textContent = "Elegí la condición IVA para ver qué tipo de factura corresponde.";
        return;
    }
    try {
        const o = await service.obtenerTiposComprobante(Number(selCondicionIva.value));
        const sugerida = o.opciones.find((t) => t.codigo === o.sugerido);

        if (o.elegible) {
            o.opciones.forEach((t) =>
                selTipoComprobante.add(new Option(`Factura ${t.letra} (cód. ${t.codigo})`, String(t.codigo))));
            const deseado = preferido !== null && o.opciones.some((t) => t.codigo === preferido) ? preferido : o.sugerido;
            selTipoComprobante.value = String(deseado);
            campoTipo.hidden = false;
            infoTipo.textContent =
                `Modo de prueba: podés elegir la clase de factura. Según la norma correspondería la Factura ${sugerida?.letra ?? ""}.`;
        } else if (sugerida) {
            infoTipo.textContent = `Se emitirá Factura ${sugerida.letra} (cód. ${sugerida.codigo}): ${sugerida.descripcion}.`;
        }
    } catch (error) {
        infoTipo.className = "info-tipo advertencia";
        infoTipo.textContent = mensajeDeError(error);
    }
}

selCondicionIva.addEventListener("change", () => void actualizarTipoComprobante());

// ---------- Formulario de factura ----------
async function abrirFormulario(factura?: FacturaEdicionDTO): Promise<void> {
    facturaEditandoId = factura ? factura.id : null;
    tituloFactura.textContent = factura ? `Editar borrador #${factura.id}` : "Nueva factura";

    [selCondicionIva, selPuntoVenta, selTipoMoneda, selListaPrecio].forEach((s) => {
        s.selectedIndex = 0;
        autoseleccionarUnica(s);
    });
    inObservaciones.value = factura?.observaciones ?? "";

    if (factura) {
        clienteForm = { id: factura.clienteId, texto: factura.clienteDenominacion };
        inClienteForm.value = clienteForm.texto;
        selCondicionIva.value = String(factura.condicionIvaId);
        selPuntoVenta.value = String(factura.puntoVentaId);
        selTipoMoneda.value = String(factura.tipoMonedaId);
        if (factura.listaPrecioId) selListaPrecio.value = String(factura.listaPrecioId);
        renglones = factura.detalles.map((d) => ({
            listaPrecioArticuloId: d.listaPrecioArticuloId,
            articuloId: d.articuloId,
            codigo: d.codigo,
            denominacion: d.denominacion,
            listaPrecioId: d.listaPrecioId,
            precioVenta: d.precioUnitario,
            cantidad: d.cantidad
        }));
    } else {
        clienteForm = null;
        inClienteForm.value = "";
        renglones = [];
        if (selListaPrecio.options.length > 1) selListaPrecio.selectedIndex = 1;
    }
    renderRenglones();

    seccionFactura.hidden = false;
    seccionFactura.scrollIntoView({ behavior: "smooth", block: "start" });

    if (!factura && consumidorFinal) {
        await aplicarCliente(consumidorFinal);
    } else {
        await actualizarTipoComprobante(factura?.tipoComprobante ?? null);
    }
}

function cerrarFormulario(): void {
    seccionFactura.hidden = true;
    facturaEditandoId = null;
    renglones = [];
}

el<HTMLButtonElement>("btnNueva").addEventListener("click", () => {
    limpiarMensaje();
    void abrirFormulario();
});

el<HTMLButtonElement>("btnCancelar").addEventListener("click", cerrarFormulario);

formFactura.addEventListener("submit", async (e) => {
    e.preventDefault();
    limpiarMensaje();

    if (!clienteForm) {
        mostrarMensaje("Elegí un cliente con el botón “Buscar cliente”", "error");
        return;
    }
    if (renglones.length === 0) {
        mostrarMensaje("Agregá al menos un artículo a la factura", "error");
        return;
    }

    const request: FacturaRequestDTO = {
        clienteId: clienteForm.id,
        condicionIvaId: Number(selCondicionIva.value),
        puntoVentaId: Number(selPuntoVenta.value),
        tipoMonedaId: Number(selTipoMoneda.value),
        tipoComprobante: selTipoComprobante.value ? Number(selTipoComprobante.value) : null,
        observaciones: inObservaciones.value.trim(),
        detalles: renglones.map((r) => ({
            listaPrecioArticuloId: r.listaPrecioArticuloId,
            cantidad: r.cantidad
        }))
    };

    const editando = facturaEditandoId !== null;
    btnGuardar.disabled = true;
    btnGuardar.textContent = "Guardando...";

    try {
        const guardada = facturaEditandoId === null
            ? await service.crearFactura(request)
            : await service.actualizarFactura(facturaEditandoId, request);

        cerrarFormulario();
        limpiarFiltros();
        facturaResaltadaId = guardada.id;
        mostrarMensaje(
            editando
                ? "Borrador actualizado correctamente"
                : "Borrador guardado. Usá “Informar a ARCA” en el listado para obtener número y CAE",
            "ok"
        );
        await buscar(0);
    } catch (error) {
        mostrarMensaje(mensajeDeError(error), "error");
    } finally {
        btnGuardar.disabled = false;
        btnGuardar.textContent = "Guardar";
    }
});

// ---------- Listado de facturas ----------
function boton(texto: string, accion: string, id: number, clase = "", titulo = ""): HTMLButtonElement {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = texto;
    b.className = clase;
    b.dataset.accion = accion;
    b.dataset.id = String(id);
    if (titulo) b.title = titulo;
    return b;
}

function celdaArca(f: FacturaReporteDTO): HTMLTableCellElement {
    const td = document.createElement("td");

    if (f.informada) {
        td.appendChild(badge("Informada", "informada"));
        const small = document.createElement("small");
        small.className = "sub";
        small.textContent = `CAE ${f.cae} · Vto ${f.caeFechaVencimiento ?? "-"}`;
        td.append(document.createElement("br"), small);
    } else if (f.motivoRechazo) {
        td.appendChild(badge("Rechazada", "rechazada", f.motivoRechazo));
    } else {
        td.appendChild(badge("Sin informar", "pendiente"));
    }
    return td;
}

function celdaAcciones(f: FacturaReporteDTO): HTMLTableCellElement {
    const contenedor = document.createElement("div");
    contenedor.className = "acciones";
    const anulada = f.estado === "ANULADA";

    if (!f.informada && !anulada) {
        contenedor.append(
            boton("Editar", "editar", f.id, "secundario", "Modificar el borrador"),
            boton("Informar a ARCA", "informar", f.id, "", "Obtener número y CAE"),
            boton("Eliminar", "eliminar", f.id, "peligro", "Borra el borrador definitivamente")
        );
    }
    if (f.informada) {
        contenedor.append(boton("PDF", "pdf", f.id, "secundario", "Ver e imprimir el comprobante"));
    }
    if (f.informada && !anulada) {
        contenedor.append(boton("Anular", "anular", f.id, "peligro", "Emite una Nota de Crédito en ARCA"));
    }

    const td = document.createElement("td");
    td.appendChild(contenedor);
    return td;
}

function renderFacturas(res: PaginaDTO<FacturaReporteDTO>): void {
    tbodyFacturas.replaceChildren();

    resumen.textContent = res.totalElementos === 0
        ? "Sin resultados"
        : `${res.totalElementos} comprobante${res.totalElementos === 1 ? "" : "s"} · página ${res.pagina + 1} de ${res.totalPaginas}`;

    renderPaginador(navPaginador, res.pagina, res.totalPaginas, (p) => void buscar(p));

    if (res.contenido.length === 0) {
        const tr = document.createElement("tr");
        const td = celda("No se encontraron facturas con esos filtros");
        td.colSpan = 8;
        tr.appendChild(td);
        tbodyFacturas.appendChild(tr);
        return;
    }

    res.contenido.forEach((f) => {
        const tr = document.createElement("tr");
        if (f.estado === "ANULADA") tr.classList.add("anulada");
        if (f.id === facturaResaltadaId) tr.classList.add("nueva");

        const tdTotal = celda(formatoNumero.format(f.importeTotal));
        tdTotal.classList.add("num");
        const tdItems = celda(String(f.cantidadItems));
        tdItems.classList.add("num");

        const tdEstado = document.createElement("td");
        tdEstado.appendChild(badge(f.estado, f.estado.toLowerCase()));

        tr.append(
            celda(formatearNumero(f)),
            celda(f.fechaEmision),
            celda(f.clienteDenominacion),
            tdTotal,
            tdItems,
            tdEstado,
            celdaArca(f),
            celdaAcciones(f)
        );
        tbodyFacturas.appendChild(tr);
    });

    const nueva = tbodyFacturas.querySelector("tr.nueva");
    if (nueva) {
        nueva.scrollIntoView({ behavior: "smooth", block: "center" });
        facturaResaltadaId = null;
    }
}

// ---------- Filtros ----------
function leerFiltros(): FacturaFiltrosDTO {
    const filtros: FacturaFiltrosDTO = {};

    if (inNumero.value !== "") filtros.numero = Number(inNumero.value);
    if (inFechaDesde.value) filtros.fechaDesde = inFechaDesde.value;
    if (inFechaHasta.value) filtros.fechaHasta = inFechaHasta.value;
    if (clienteFiltro) filtros.clienteId = clienteFiltro.id;
    if (selInformada.value !== "") filtros.informada = selInformada.value === "true";
    if (selEstado.value) filtros.estado = selEstado.value;

    return filtros;
}

function limpiarFiltros(): void {
    formFiltros.reset();
    clienteFiltro = null;
    inClienteFiltro.value = "";
}

async function buscar(pagina = 0): Promise<void> {
    if (inFechaDesde.value && inFechaHasta.value && inFechaDesde.value > inFechaHasta.value) {
        mostrarMensaje("La fecha “Desde” no puede ser posterior a “Hasta”", "error");
        return;
    }

    const numero = ++ultimaBusqueda;
    resumen.textContent = "Cargando...";

    try {
        const res = await service.buscarFacturas(leerFiltros(), pagina, TAMANIO_PAGINA);
        if (numero !== ultimaBusqueda) return;

        if (res.contenido.length === 0 && pagina > 0 && res.totalPaginas > 0) {
            await buscar(res.totalPaginas - 1);
            return;
        }
        renderFacturas(res);
    } catch (error) {
        if (numero !== ultimaBusqueda) return;
        resumen.textContent = "No se pudo cargar el listado";
        mostrarMensaje(mensajeDeError(error), "error");
    }
}

formFiltros.addEventListener("submit", (e) => {
    e.preventDefault();
    limpiarMensaje();
    void buscar(0);
});

[inFechaDesde, inFechaHasta, selInformada, selEstado].forEach((campo) => {
    campo.addEventListener("change", () => {
        limpiarMensaje();
        void buscar(0);
    });
});

el<HTMLButtonElement>("btnLimpiar").addEventListener("click", () => {
    limpiarFiltros();
    limpiarMensaje();
    void buscar(0);
});

// ---------- Acciones del listado ----------
async function editar(id: number): Promise<void> {
    const factura = await service.obtenerFactura(id);
    limpiarMensaje();
    await abrirFormulario(factura);
}

async function informar(id: number): Promise<void> {
    if (!confirm("¿Informar esta factura a ARCA?\n\nARCA le asignará número y CAE. Después ya no se podrá modificar ni eliminar, solo anular.")) return;

    mostrarMensaje("Informando a ARCA, esperá unos segundos...", "ok");
    const r = await service.informarFactura(id);
    facturaResaltadaId = r.id;
    mostrarMensaje(`Factura informada. Nº ${formatearNumero(r)} · CAE ${r.cae}`, "ok");
    await buscar(0);
}

async function abrirPdf(id: number): Promise<void> {
    const blob = await service.descargarPdf(id);
    const urlTemporal = URL.createObjectURL(blob);

    const enlace = document.createElement("a");
    enlace.href = urlTemporal;
    enlace.target = "_blank";
    enlace.rel = "noopener";
    enlace.click();

    window.setTimeout(() => URL.revokeObjectURL(urlTemporal), 60_000);
}

async function anular(id: number): Promise<void> {
    if (!confirm("¿Anular esta factura?\n\nSe emitirá una Nota de Crédito en ARCA que la deja sin efecto. No se puede deshacer.")) return;

    mostrarMensaje("Emitiendo Nota de Crédito en ARCA, esperá unos segundos...", "ok");
    const r = await service.actualizarEstado(id, "ANULADA");
    mostrarMensaje(`Factura Nº ${formatearNumero(r)} anulada con Nota de Crédito`, "ok");
    await buscar(0);
}

async function eliminar(id: number): Promise<void> {
    if (!confirm("¿Eliminar este borrador DEFINITIVAMENTE?\n\nNo se puede deshacer.")) return;

    await service.eliminarFactura(id);
    mostrarMensaje("Borrador eliminado", "ok");
    await buscar(0);
}

tbodyFacturas.addEventListener("click", async (e) => {
    const target = e.target;
    if (!(target instanceof HTMLButtonElement)) return;

    const accion = target.dataset.accion;
    const id = Number(target.dataset.id);
    if (!accion || Number.isNaN(id)) return;

    target.disabled = true;
    try {
        switch (accion) {
            case "editar": await editar(id); break;
            case "informar": await informar(id); break;
            case "pdf": await abrirPdf(id); break;
            case "anular": await anular(id); break;
            case "eliminar": await eliminar(id); break;
        }
    } catch (error) {
        mostrarMensaje(mensajeDeError(error), "error");
        void buscar(0);
    } finally {
        target.disabled = false;
    }
});

// ---------- Alta de cliente ----------
const dlgNuevoCliente = el<HTMLDialogElement>("dlgNuevoCliente");
const formNuevoCliente = el<HTMLFormElement>("formNuevoCliente");
const ncDenominacion = el<HTMLInputElement>("ncDenominacion");
const ncDocumento = el<HTMLInputElement>("ncDocumento");
const ncCondicionIva = el<HTMLSelectElement>("ncCondicionIva");
const ncEmail = el<HTMLInputElement>("ncEmail");
const ncTelefono = el<HTMLInputElement>("ncTelefono");
const ncCalle = el<HTMLInputElement>("ncCalle");
const ncNumeroCalle = el<HTMLInputElement>("ncNumeroCalle");
const ncError = el<HTMLElement>("ncError");
const btnGuardarCliente = el<HTMLButtonElement>("btnGuardarCliente");

function copiarOpciones(origen: HTMLSelectElement, destino: HTMLSelectElement): void {
    destino.replaceChildren(...Array.from(origen.options).map((o) => new Option(o.text, o.value)));
    destino.selectedIndex = 0;
}

btnNuevoCliente.addEventListener("click", () => {
    formNuevoCliente.reset();
    ncError.hidden = true;
    copiarOpciones(selCondicionIva, ncCondicionIva);
    dlgNuevoCliente.showModal();
    ncDenominacion.focus();
});

formNuevoCliente.addEventListener("submit", async (e) => {
    e.preventDefault();
    ncError.hidden = true;

    const request: ClienteRequestDTO = {
        denominacion: ncDenominacion.value.trim(),
        cuitCuil: ncDocumento.value.trim(),
        condicionIvaId: Number(ncCondicionIva.value),
        email: ncEmail.value.trim(),
        telefono: ncTelefono.value.trim(),
        calle: ncCalle.value.trim(),
        numeroCalle: ncNumeroCalle.value.trim()
    };

    btnGuardarCliente.disabled = true;
    btnGuardarCliente.textContent = "Guardando...";
    try {
        const c: ClienteOpcionDTO = await service.crearCliente(request);
        dlgNuevoCliente.close();
        dlgCliente.close();

        await aplicarCliente({
            id: c.id,
            texto: `${c.denominacion} (${c.cuitCuil})`,
            condicionIvaId: c.condicionIvaId
        });
        mostrarMensaje(`Cliente “${c.denominacion}” creado y seleccionado`, "ok");
    } catch (error) {
        ncError.textContent = mensajeDeError(error);
        ncError.hidden = false;
    } finally {
        btnGuardarCliente.disabled = false;
        btnGuardarCliente.textContent = "Guardar cliente";
    }
});

// ---------- Catálogos ----------
async function cargarCatalogos(): Promise<void> {
    const [iva, puntos, monedas, listas, consumidor, rubros] = await Promise.allSettled([
        service.obtenerCondicionesIva(),
        service.obtenerPuntosVenta(),
        service.obtenerTiposMoneda(),
        service.obtenerListasPrecio(),
        service.obtenerConsumidorFinal(),
        service.obtenerRubros()
    ]);

    const fallos: string[] = [];
    const aplicar = (
        resultado: PromiseSettledResult<OpcionDTO[]>,
        select: HTMLSelectElement,
        placeholder: string,
        nombre: string
    ): void => {
        if (resultado.status === "fulfilled") {
            llenarSelect(select, resultado.value, placeholder);
        } else {
            select.replaceChildren(new Option(`Error al cargar ${nombre}`, ""));
            fallos.push(`${nombre}: ${mensajeDeError(resultado.reason)}`);
        }
    };

    aplicar(iva, selCondicionIva, "Seleccioná condición IVA", "condiciones IVA");
    aplicar(puntos, selPuntoVenta, "Seleccioná punto de venta", "puntos de venta");
    aplicar(monedas, selTipoMoneda, "Seleccioná moneda", "monedas");

    if (listas.status === "fulfilled") {
        descuentoPorLista.clear();
        nombrePorLista.clear();
        listas.value.forEach((l) => {
            descuentoPorLista.set(l.id, l.tipo === "MAYORISTA" ? l.descuento : 0);
            nombrePorLista.set(l.id, l.descripcion);
        });
        llenarSelect(
            selListaPrecio,
            listas.value.map((l) => ({
                id: l.id,
                descripcion: l.tipo === "MAYORISTA" && l.descuento > 0
                    ? `${l.descripcion} (${l.descuento} % de descuento)`
                    : l.descripcion
            })),
            "Seleccioná el tipo de venta"
        );
    } else {
        selListaPrecio.replaceChildren(new Option("Error al cargar listas de precios", ""));
        fallos.push(`listas de precios: ${mensajeDeError(listas.reason)}`);
    }

    if (rubros.status === "fulfilled") {
        selRubroModal.replaceChildren(
            new Option("Todas las categorías", "0"),
            ...rubros.value.map((r) => new Option(r.descripcion, String(r.id)))
        );
    } else {
        fallos.push(`categorías: ${mensajeDeError(rubros.reason)}`);
    }

    if (consumidor.status === "fulfilled") {
        const c = consumidor.value;
        consumidorFinal = {
            id: c.id,
            texto: `${c.denominacion} (${c.cuitCuil})`,
            condicionIvaId: c.condicionIvaId
        };
    } else {
        fallos.push(`consumidor final: ${mensajeDeError(consumidor.reason)}`);
    }

    if (fallos.length > 0) {
        mostrarMensaje(`No se pudieron cargar: ${fallos.join(" | ")}`, "error");
    }
}

void buscar(0);
void cargarCatalogos();