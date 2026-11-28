import { ApiError, FacturaService } from "./service/FacturaService.js";
import { SelectorModal, renderPaginador } from "./ui/componentes.js";
const IVA = 0.21;
const TAMANIO_PAGINA = 10;
const service = new FacturaService();
const formatoNumero = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
let renglones = [];
let facturaEditandoId = null;
let facturaResaltadaId = null;
let clienteForm = null;
let clienteFiltro = null;
let destinoCliente = "form";
let ultimaBusqueda = 0;
function el(id) {
    const elemento = document.getElementById(id);
    if (!elemento)
        throw new Error(`No existe el elemento con id "${id}" en el HTML`);
    return elemento;
}
const formFiltros = el("formFiltros");
const inNumero = el("numero");
const inFechaDesde = el("fechaDesde");
const inFechaHasta = el("fechaHasta");
const inClienteFiltro = el("clienteFiltro");
const selInformada = el("informada");
const selEstado = el("estado");
const seccionFactura = el("seccionFactura");
const tituloFactura = el("tituloFactura");
const formFactura = el("formFactura");
const inClienteForm = el("clienteForm");
const selCondicionIva = el("condicionIvaId");
const selPuntoVenta = el("puntoVentaId");
const selTipoMoneda = el("tipoMonedaId");
const inObservaciones = el("observaciones");
const spanNeto = el("totalNeto");
const spanIva = el("totalIva");
const spanTotal = el("totalGeneral");
const btnGuardar = el("btnGuardarFactura");
const tbodyItems = el("tablaItems");
const tbodyFacturas = el("tablaFacturas");
const navPaginador = el("paginador");
const resumen = el("resumenListado");
const divMensajes = el("mensajes");
let temporizadorMensaje;
function limpiarMensaje() {
    window.clearTimeout(temporizadorMensaje);
    divMensajes.textContent = "";
    divMensajes.className = "";
}
function mostrarMensaje(texto, tipo) {
    window.clearTimeout(temporizadorMensaje);
    divMensajes.textContent = texto;
    divMensajes.className = tipo;
    divMensajes.scrollIntoView({ behavior: "smooth", block: "nearest" });
    if (tipo === "ok")
        temporizadorMensaje = window.setTimeout(limpiarMensaje, 7000);
}
function mensajeDeError(error) {
    if (error instanceof ApiError && error.errores) {
        return `${error.message}: ${Object.values(error.errores).join(". ")}`;
    }
    return error instanceof Error ? error.message : "Error desconocido";
}
function celda(texto) {
    const td = document.createElement("td");
    td.textContent = texto;
    return td;
}
function badge(texto, clase, titulo = "") {
    const span = document.createElement("span");
    span.className = `badge ${clase}`;
    span.textContent = texto;
    if (titulo)
        span.title = titulo;
    return span;
}
function formatearNumero(f) {
    if (f.numeroFactura === null)
        return "Sin número";
    return `${String(f.puntoVentaNumero).padStart(4, "0")}-${String(f.numeroFactura).padStart(8, "0")}`;
}
function autoseleccionarUnica(select) {
    if (select.options.length === 2)
        select.selectedIndex = 1;
}
function llenarSelect(select, opciones, placeholder) {
    select.replaceChildren(new Option(placeholder, ""));
    opciones.forEach((o) => select.add(new Option(o.descripcion, String(o.id))));
    autoseleccionarUnica(select);
}
const selectorClientes = new SelectorModal({
    dialog: el("dlgCliente"),
    formBusqueda: el("formBuscarCliente"),
    inputTexto: el("textoCliente"),
    tbody: el("tablaClientes"),
    paginador: el("paginadorClientes"),
    columnas: 3,
    buscar: (texto, pagina) => service.buscarClientes(texto, pagina),
    celdas: (c) => [c.denominacion, c.cuitCuil],
    alElegir: (c) => {
        const elegido = { id: c.id, texto: `${c.denominacion} (${c.cuitCuil})` };
        if (destinoCliente === "filtro") {
            clienteFiltro = elegido;
            inClienteFiltro.value = elegido.texto;
            limpiarMensaje();
            void buscar(0);
        }
        else {
            clienteForm = elegido;
            inClienteForm.value = elegido.texto;
        }
    }
});
const selectorArticulos = new SelectorModal({
    dialog: el("dlgArticulo"),
    formBusqueda: el("formBuscarArticulo"),
    inputTexto: el("textoArticulo"),
    tbody: el("tablaArticulos"),
    paginador: el("paginadorArticulos"),
    columnas: 4,
    buscar: (texto, pagina) => service.buscarArticulos(texto, pagina),
    celdas: (a) => [a.codigo, a.denominacion, `$ ${formatoNumero.format(a.precioVenta)}`],
    alElegir: (a) => agregarArticulo(a)
});
el("btnClienteFiltro").addEventListener("click", () => {
    destinoCliente = "filtro";
    selectorClientes.abrir();
});
el("btnQuitarClienteFiltro").addEventListener("click", () => {
    clienteFiltro = null;
    inClienteFiltro.value = "";
    void buscar(0);
});
el("btnClienteForm").addEventListener("click", () => {
    destinoCliente = "form";
    selectorClientes.abrir();
});
el("btnAgregarItem").addEventListener("click", () => selectorArticulos.abrir());
function agregarArticulo(a) {
    const existente = renglones.find((r) => r.listaPrecioArticuloId === a.listaPrecioArticuloId);
    if (existente) {
        existente.cantidad += 1;
    }
    else {
        renglones.push({
            listaPrecioArticuloId: a.listaPrecioArticuloId,
            codigo: a.codigo,
            denominacion: a.denominacion,
            precioVenta: a.precioVenta,
            cantidad: 1
        });
    }
    renderRenglones();
}
function netoRenglon(r) {
    return r.precioVenta * (r.cantidad || 0);
}
function actualizarTotales() {
    const neto = renglones.reduce((acc, r) => acc + netoRenglon(r), 0);
    spanNeto.textContent = formatoNumero.format(neto);
    spanIva.textContent = formatoNumero.format(neto * IVA);
    spanTotal.textContent = formatoNumero.format(neto * (1 + IVA));
}
function renderRenglones() {
    tbodyItems.replaceChildren();
    if (renglones.length === 0) {
        const tr = document.createElement("tr");
        const td = celda("Todavía no agregaste artículos. Usá el botón “+ Agregar artículo”.");
        td.colSpan = 5;
        tr.appendChild(td);
        tbodyItems.appendChild(tr);
        actualizarTotales();
        return;
    }
    renglones.forEach((renglon) => {
        const tr = document.createElement("tr");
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
        const tdSubtotal = celda(formatoNumero.format(netoRenglon(renglon)));
        tdSubtotal.classList.add("num");
        inCantidad.addEventListener("input", () => {
            renglon.cantidad = Number(inCantidad.value);
            tdSubtotal.textContent = formatoNumero.format(netoRenglon(renglon));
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
        tr.append(celda(`${renglon.codigo} - ${renglon.denominacion}`), tdCantidad, tdPrecio, tdSubtotal, tdAccion);
        tbodyItems.appendChild(tr);
    });
    actualizarTotales();
}
function abrirFormulario(factura) {
    facturaEditandoId = factura ? factura.id : null;
    tituloFactura.textContent = factura ? `Editar borrador #${factura.id}` : "Nueva factura";
    clienteForm = factura ? { id: factura.clienteId, texto: factura.clienteDenominacion } : null;
    inClienteForm.value = clienteForm ? clienteForm.texto : "";
    [selCondicionIva, selPuntoVenta, selTipoMoneda].forEach((s) => {
        s.selectedIndex = 0;
        autoseleccionarUnica(s);
    });
    if (factura) {
        selCondicionIva.value = String(factura.condicionIvaId);
        selPuntoVenta.value = String(factura.puntoVentaId);
        selTipoMoneda.value = String(factura.tipoMonedaId);
    }
    inObservaciones.value = factura?.observaciones ?? "";
    renglones = factura
        ? factura.detalles.map((d) => ({
            listaPrecioArticuloId: d.listaPrecioArticuloId,
            codigo: d.codigo,
            denominacion: d.denominacion,
            precioVenta: d.precioUnitario,
            cantidad: d.cantidad
        }))
        : [];
    renderRenglones();
    seccionFactura.hidden = false;
    seccionFactura.scrollIntoView({ behavior: "smooth", block: "start" });
}
function cerrarFormulario() {
    seccionFactura.hidden = true;
    facturaEditandoId = null;
    renglones = [];
}
el("btnNueva").addEventListener("click", () => {
    limpiarMensaje();
    abrirFormulario();
});
el("btnCancelar").addEventListener("click", cerrarFormulario);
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
    const request = {
        clienteId: clienteForm.id,
        condicionIvaId: Number(selCondicionIva.value),
        puntoVentaId: Number(selPuntoVenta.value),
        tipoMonedaId: Number(selTipoMoneda.value),
        observaciones: inObservaciones.value.trim(),
        detalles: renglones.map((r) => ({ listaPrecioArticuloId: r.listaPrecioArticuloId, cantidad: r.cantidad }))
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
        mostrarMensaje(editando
            ? "Borrador actualizado correctamente"
            : "Borrador guardado. Usá “Informar a ARCA” en el listado para obtener número y CAE", "ok");
        await buscar(0);
    }
    catch (error) {
        mostrarMensaje(mensajeDeError(error), "error");
    }
    finally {
        btnGuardar.disabled = false;
        btnGuardar.textContent = "Guardar";
    }
});
function boton(texto, accion, id, clase = "", titulo = "") {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = texto;
    b.className = clase;
    b.dataset.accion = accion;
    b.dataset.id = String(id);
    if (titulo)
        b.title = titulo;
    return b;
}
function celdaArca(f) {
    const td = document.createElement("td");
    if (f.informada) {
        td.appendChild(badge("Informada", "informada"));
        const small = document.createElement("small");
        small.className = "sub";
        small.textContent = `CAE ${f.cae} · Vto ${f.caeFechaVencimiento ?? "-"}`;
        td.append(document.createElement("br"), small);
    }
    else if (f.motivoRechazo) {
        td.appendChild(badge("Rechazada", "rechazada", f.motivoRechazo));
    }
    else {
        td.appendChild(badge("Sin informar", "pendiente"));
    }
    return td;
}
function celdaAcciones(f) {
    const contenedor = document.createElement("div");
    contenedor.className = "acciones";
    const anulada = f.estado === "ANULADA";
    if (!f.informada && !anulada) {
        contenedor.append(boton("Editar", "editar", f.id, "secundario", "Modificar el borrador"), boton("Informar a ARCA", "informar", f.id, "", "Obtener número y CAE"), boton("Eliminar", "eliminar", f.id, "peligro", "Borra el borrador definitivamente"));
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
function renderFacturas(res) {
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
        if (f.estado === "ANULADA")
            tr.classList.add("anulada");
        if (f.id === facturaResaltadaId)
            tr.classList.add("nueva");
        const tdTotal = celda(formatoNumero.format(f.importeTotal));
        tdTotal.classList.add("num");
        const tdItems = celda(String(f.cantidadItems));
        tdItems.classList.add("num");
        const tdEstado = document.createElement("td");
        tdEstado.appendChild(badge(f.estado, f.estado.toLowerCase()));
        tr.append(celda(formatearNumero(f)), celda(f.fechaEmision), celda(f.clienteDenominacion), tdTotal, tdItems, tdEstado, celdaArca(f), celdaAcciones(f));
        tbodyFacturas.appendChild(tr);
    });
    const nueva = tbodyFacturas.querySelector("tr.nueva");
    if (nueva) {
        nueva.scrollIntoView({ behavior: "smooth", block: "center" });
        facturaResaltadaId = null;
    }
}
function leerFiltros() {
    const filtros = {};
    if (inNumero.value !== "")
        filtros.numero = Number(inNumero.value);
    if (inFechaDesde.value)
        filtros.fechaDesde = inFechaDesde.value;
    if (inFechaHasta.value)
        filtros.fechaHasta = inFechaHasta.value;
    if (clienteFiltro)
        filtros.clienteId = clienteFiltro.id;
    if (selInformada.value !== "")
        filtros.informada = selInformada.value === "true";
    if (selEstado.value)
        filtros.estado = selEstado.value;
    return filtros;
}
function limpiarFiltros() {
    formFiltros.reset();
    clienteFiltro = null;
    inClienteFiltro.value = "";
}
async function buscar(pagina = 0) {
    if (inFechaDesde.value && inFechaHasta.value && inFechaDesde.value > inFechaHasta.value) {
        mostrarMensaje("La fecha “Desde” no puede ser posterior a “Hasta”", "error");
        return;
    }
    const numero = ++ultimaBusqueda;
    resumen.textContent = "Cargando...";
    try {
        const res = await service.buscarFacturas(leerFiltros(), pagina, TAMANIO_PAGINA);
        if (numero !== ultimaBusqueda)
            return; // llegó una búsqueda más nueva
        if (res.contenido.length === 0 && pagina > 0 && res.totalPaginas > 0) {
            await buscar(res.totalPaginas - 1);
            return;
        }
        renderFacturas(res);
    }
    catch (error) {
        if (numero !== ultimaBusqueda)
            return;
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
el("btnLimpiar").addEventListener("click", () => {
    limpiarFiltros();
    limpiarMensaje();
    void buscar(0);
});
async function editar(id) {
    const factura = await service.obtenerFactura(id);
    limpiarMensaje();
    abrirFormulario(factura);
}
async function informar(id) {
    if (!confirm("¿Informar esta factura a ARCA?\n\nARCA le asignará número y CAE. Después ya no se podrá modificar ni eliminar, solo anular."))
        return;
    mostrarMensaje("Informando a ARCA, esperá unos segundos...", "ok");
    const r = await service.informarFactura(id);
    facturaResaltadaId = r.id;
    mostrarMensaje(`Factura informada. Nº ${formatearNumero(r)} · CAE ${r.cae}`, "ok");
    await buscar(0);
}
async function abrirPdf(id) {
    const blob = await service.descargarPdf(id);
    const urlTemporal = URL.createObjectURL(blob);
    const enlace = document.createElement("a");
    enlace.href = urlTemporal;
    enlace.target = "_blank";
    enlace.rel = "noopener";
    enlace.click();
    window.setTimeout(() => URL.revokeObjectURL(urlTemporal), 60000);
}
async function anular(id) {
    if (!confirm("¿Anular esta factura?\n\nSe emitirá una Nota de Crédito en ARCA que la deja sin efecto. No se puede deshacer."))
        return;
    mostrarMensaje("Emitiendo Nota de Crédito en ARCA, esperá unos segundos...", "ok");
    const r = await service.actualizarEstado(id, "ANULADA");
    mostrarMensaje(`Factura Nº ${formatearNumero(r)} anulada con Nota de Crédito`, "ok");
    await buscar(0);
}
async function eliminar(id) {
    if (!confirm("¿Eliminar este borrador DEFINITIVAMENTE?\n\nNo se puede deshacer."))
        return;
    await service.eliminarFactura(id);
    mostrarMensaje("Borrador eliminado", "ok");
    await buscar(0);
}
tbodyFacturas.addEventListener("click", async (e) => {
    const target = e.target;
    if (!(target instanceof HTMLButtonElement))
        return;
    const accion = target.dataset.accion;
    const id = Number(target.dataset.id);
    if (!accion || Number.isNaN(id))
        return;
    target.disabled = true;
    try {
        switch (accion) {
            case "editar":
                await editar(id);
                break;
            case "informar":
                await informar(id);
                break;
            case "pdf":
                await abrirPdf(id);
                break;
            case "anular":
                await anular(id);
                break;
            case "eliminar":
                await eliminar(id);
                break;
        }
    }
    catch (error) {
        mostrarMensaje(mensajeDeError(error), "error");
        void buscar(0);
    }
    finally {
        target.disabled = false;
    }
});
async function cargarCatalogos() {
    const [iva, puntos, monedas] = await Promise.allSettled([
        service.obtenerCondicionesIva(),
        service.obtenerPuntosVenta(),
        service.obtenerTiposMoneda()
    ]);
    const fallos = [];
    const aplicar = (resultado, select, placeholder, nombre) => {
        if (resultado.status === "fulfilled") {
            llenarSelect(select, resultado.value, placeholder);
        }
        else {
            select.replaceChildren(new Option(`Error al cargar ${nombre}`, ""));
            fallos.push(`${nombre}: ${mensajeDeError(resultado.reason)}`);
        }
    };
    aplicar(iva, selCondicionIva, "Seleccioná condición IVA", "condiciones IVA");
    aplicar(puntos, selPuntoVenta, "Seleccioná punto de venta", "puntos de venta");
    aplicar(monedas, selTipoMoneda, "Seleccioná moneda", "monedas");
    if (fallos.length > 0) {
        mostrarMensaje(`No se pudieron cargar: ${fallos.join(" | ")}`, "error");
    }
}
void buscar(0);
void cargarCatalogos();
//# sourceMappingURL=app.js.map