import { ApiError, FacturaService } from "./service/FacturaService.js";
import { SelectorModal, renderPaginador } from "./ui/componentes.js";
const IVA = 0.21; // debe coincidir con FacturaService.java
const FACTURA_C = 11; // la Factura C no discrimina IVA
const TAMANIO_PAGINA = 10;
const TEXTO_CONSUMIDOR_FINAL = "Consumidor Final (sin identificar)";
const service = new FacturaService();
const formatoNumero = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// ---------- Estado en memoria ----------
let renglones = [];
let facturaEditandoId = null;
let facturaResaltadaId = null;
let clienteForm = null; // null = Consumidor Final
let clienteFiltro = null;
let condicionConsumidorFinalId = null;
let destinoCliente = "form";
let ultimaBusqueda = 0;
let tipoComprobanteActual = null; // 1 = A, 6 = B, 11 = C
let listaVigenteId = ""; // lista con la que están calculados los renglones
// ---------- Acceso al DOM ----------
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
const selListaPrecio = el("listaPrecioId");
const selTipoComprobante = el("tipoComprobante");
const campoTipo = el("campoTipo");
const selPuntoVenta = el("puntoVentaId");
const selTipoMoneda = el("tipoMonedaId");
const inObservaciones = el("observaciones");
const infoTipo = el("infoTipo");
const spanSubtotal = el("totalSubtotal");
const etiquetaIva = el("etiquetaIva");
const spanIva = el("totalIva");
const spanTotal = el("totalGeneral");
const btnGuardar = el("btnGuardarFactura");
const selRubroModal = el("rubroModal");
const contadorModal = el("contadorModal");
const tbodyItems = el("tablaItems");
const tbodyFacturas = el("tablaFacturas");
const navPaginador = el("paginador");
const resumen = el("resumenListado");
const divMensajes = el("mensajes");
const dlgCliente = el("dlgCliente");
const btnNuevoCliente = el("btnNuevoCliente");
// ---------- Mensajes ----------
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
// ---------- Utilidades de DOM ----------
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
// ---------- Cálculo de importes (mismas reglas y redondeos que FacturaService.java) ----------
function redondear(valor) {
    return Math.round(valor * 100) / 100;
}
// El IVA lo define el TIPO DE COMPROBANTE, no la lista: A y B suman 21 %, la C no tiene IVA
function conIva() {
    return tipoComprobanteActual !== FACTURA_C;
}
function precioConIva(neto) {
    return conIva() ? redondear(neto * (1 + IVA)) : neto;
}
function subtotalSinIva(r) {
    return redondear(r.precioNeto * (r.cantidad || 0));
}
function ivaRenglon(r) {
    return conIva() ? redondear(subtotalSinIva(r) * IVA) : 0;
}
function totalRenglon(r) {
    return redondear(subtotalSinIva(r) + ivaRenglon(r));
}
function describirTratamientoIva(tipo) {
    switch (tipo) {
        case 1: return "Factura A: los precios de la lista son netos y el IVA (21 %) se discrimina aparte.";
        case 6: return "Factura B: el precio final incluye el IVA (21 %), que se informa como IVA contenido.";
        default: return "Factura C: no discrimina IVA; el precio final es el precio de la lista.";
    }
}
// ---------- Ventanas modales (explorador de clientes y de artículos) ----------
const selectorClientes = new SelectorModal({
    dialog: dlgCliente,
    formBusqueda: el("formBuscarCliente"),
    inputTexto: el("textoCliente"),
    tbody: el("tablaClientes"),
    paginador: el("paginadorClientes"),
    columnas: 3,
    buscar: (texto, pagina) => service.buscarClientes(texto, pagina),
    celdas: (c) => [c.denominacion, c.cuitCuil],
    alElegir: (c) => {
        const elegido = {
            id: c.id,
            texto: `${c.denominacion} (${c.cuitCuil})`,
            condicionIvaId: c.condicionIvaId
        };
        if (destinoCliente === "filtro") {
            clienteFiltro = elegido;
            inClienteFiltro.value = elegido.texto;
            limpiarMensaje();
            void buscar(0);
        }
        else {
            void aplicarCliente(elegido);
        }
    }
});
// Lista los ListaPrecioArticulo de la lista elegida: precio neto de la lista y precio final (con IVA si corresponde)
const selectorArticulos = new SelectorModal({
    dialog: el("dlgArticulo"),
    formBusqueda: el("formBuscarArticulo"),
    inputTexto: el("textoArticulo"),
    tbody: el("tablaArticulos"),
    paginador: el("paginadorArticulos"),
    columnas: 6,
    cerrarAlElegir: false, // se pueden agregar varios artículos seguidos
    textoBoton: "Agregar",
    buscar: (texto, pagina) => service.buscarArticulos(Number(selListaPrecio.value), Number(selRubroModal.value), texto, pagina),
    celdas: (a) => [
        a.codigo,
        a.denominacion,
        a.rubro,
        `$ ${formatoNumero.format(a.precioVenta)}`,
        `$ ${formatoNumero.format(precioConIva(a.precioVenta))}`
    ],
    alElegir: (a) => agregarArticulo(a)
});
el("btnClienteFiltro").addEventListener("click", () => {
    destinoCliente = "filtro";
    btnNuevoCliente.hidden = true;
    selectorClientes.abrir();
});
el("btnQuitarClienteFiltro").addEventListener("click", () => {
    clienteFiltro = null;
    inClienteFiltro.value = "";
    void buscar(0);
});
el("btnClienteForm").addEventListener("click", () => {
    destinoCliente = "form";
    btnNuevoCliente.hidden = false;
    selectorClientes.abrir();
});
function nombreListaActual() {
    return selListaPrecio.selectedOptions[0]?.text ?? "";
}
function actualizarContadorModal() {
    const unidades = renglones.reduce((acc, r) => acc + (r.cantidad || 0), 0);
    const resumenFactura = renglones.length === 0
        ? "Todavía no agregaste artículos a la factura."
        : `En la factura: ${renglones.length} renglón${renglones.length === 1 ? "" : "es"} · ${unidades} unidades.`;
    contadorModal.textContent = `Tipo de venta: ${nombreListaActual()}. ${resumenFactura}`;
}
function abrirModalArticulos() {
    if (!selListaPrecio.value) {
        mostrarMensaje("Elegí primero el tipo de venta", "error");
        selListaPrecio.focus();
        return;
    }
    selRubroModal.value = "0";
    actualizarContadorModal();
    selectorArticulos.abrir();
}
selRubroModal.addEventListener("change", () => selectorArticulos.recargar());
el("btnAgregarItem").addEventListener("click", abrirModalArticulos);
// ---------- Renglones de la factura ----------
function agregarArticulo(a) {
    const existente = renglones.find((r) => r.listaPrecioArticuloId === a.id);
    if (existente) {
        existente.cantidad += 1;
    }
    else {
        renglones.push({
            listaPrecioArticuloId: a.id,
            articuloId: a.articuloId,
            codigo: a.codigo,
            denominacion: a.denominacion,
            precioNeto: a.precioVenta,
            cantidad: 1
        });
    }
    renderRenglones();
    actualizarContadorModal();
}
function actualizarTotales() {
    const subtotal = redondear(renglones.reduce((acc, r) => acc + subtotalSinIva(r), 0));
    const iva = redondear(renglones.reduce((acc, r) => acc + ivaRenglon(r), 0));
    switch (tipoComprobanteActual) {
        case 1:
            etiquetaIva.textContent = "IVA 21 % (discriminado)";
            break;
        case 6:
            etiquetaIva.textContent = "IVA 21 % (contenido)";
            break;
        case FACTURA_C:
            etiquetaIva.textContent = "IVA (Factura C: no se discrimina)";
            break;
        default: etiquetaIva.textContent = "IVA 21 %";
    }
    spanSubtotal.textContent = formatoNumero.format(subtotal);
    spanIva.textContent = formatoNumero.format(iva);
    spanTotal.textContent = formatoNumero.format(redondear(subtotal + iva));
}
function renderRenglones() {
    tbodyItems.replaceChildren();
    if (renglones.length === 0) {
        const tr = document.createElement("tr");
        const td = celda("Todavía no agregaste artículos. Usá el botón “+ Agregar artículos”.");
        td.colSpan = 6;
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
        const tdPrecio = celda(formatoNumero.format(renglon.precioNeto));
        tdPrecio.classList.add("num");
        const tdSubtotal = celda(formatoNumero.format(subtotalSinIva(renglon)));
        tdSubtotal.classList.add("num");
        const tdFinal = celda(formatoNumero.format(totalRenglon(renglon)));
        tdFinal.classList.add("num");
        // Solo se actualizan los números: no se redibuja la tabla para no perder el foco
        inCantidad.addEventListener("input", () => {
            renglon.cantidad = Number(inCantidad.value);
            tdSubtotal.textContent = formatoNumero.format(subtotalSinIva(renglon));
            tdFinal.textContent = formatoNumero.format(totalRenglon(renglon));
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
        tr.append(celda(`${renglon.codigo} - ${renglon.denominacion}`), tdCantidad, tdPrecio, tdSubtotal, tdFinal, tdAccion);
        tbodyItems.appendChild(tr);
    });
    actualizarTotales();
}
// Pasa todos los renglones al precio vigente de la lista indicada (ListaPrecioArticulo de cada artículo en esa lista)
async function repreciar(listaId) {
    if (renglones.length === 0)
        return;
    try {
        const ids = Array.from(new Set(renglones.map((r) => r.articuloId)));
        const precios = await service.obtenerPrecios(listaId, ids);
        const porArticulo = new Map(precios.map((p) => [p.articuloId, p]));
        const sinPrecio = [];
        renglones = renglones.filter((r) => {
            const p = porArticulo.get(r.articuloId);
            if (!p) {
                sinPrecio.push(r.denominacion);
                return false; // sin precio vigente en esa lista no se puede facturar
            }
            r.listaPrecioArticuloId = p.id;
            r.precioNeto = p.precioVenta;
            return true;
        });
        renderRenglones();
        if (sinPrecio.length > 0) {
            mostrarMensaje(`Se quitaron artículos sin precio vigente en esta lista: ${sinPrecio.join(", ")}`, "error");
        }
    }
    catch (error) {
        mostrarMensaje(mensajeDeError(error), "error");
    }
}
// Cambiar el tipo de venta con artículos cargados recalcula toda la factura con la nueva lista
selListaPrecio.addEventListener("change", async () => {
    const nueva = selListaPrecio.value;
    if (renglones.length === 0) {
        listaVigenteId = nueva;
        return;
    }
    if (!nueva || !confirm("Cambiar el tipo de venta recalcula los precios de los artículos de la factura con la nueva lista.\n\n¿Continuar?")) {
        selListaPrecio.value = listaVigenteId;
        return;
    }
    listaVigenteId = nueva;
    await repreciar(Number(nueva));
});
// ---------- Cliente y tipo de comprobante ----------
// null = Consumidor Final (la factura se guarda sin cliente)
async function aplicarCliente(c) {
    clienteForm = c;
    inClienteForm.value = c ? c.texto : TEXTO_CONSUMIDOR_FINAL;
    const condicion = c ? c.condicionIvaId : condicionConsumidorFinalId;
    if (condicion)
        selCondicionIva.value = String(condicion);
    await actualizarTipoComprobante();
}
// Define la clase de factura (A, B o C) y con ella el tratamiento del IVA de toda la factura
async function actualizarTipoComprobante(preferido = null) {
    infoTipo.className = "info-tipo";
    campoTipo.hidden = true;
    selTipoComprobante.replaceChildren();
    if (!selCondicionIva.value) {
        tipoComprobanteActual = null;
        infoTipo.textContent = "Elegí la condición IVA para ver qué tipo de factura corresponde.";
        renderRenglones();
        return;
    }
    try {
        const o = await service.obtenerTiposComprobante(Number(selCondicionIva.value));
        const sugerida = o.opciones.find((t) => t.codigo === o.sugerido);
        let tipo = o.sugerido;
        if (o.elegible) {
            o.opciones.forEach((t) => selTipoComprobante.add(new Option(`Factura ${t.letra} (cód. ${t.codigo})`, String(t.codigo))));
            tipo = preferido !== null && o.opciones.some((t) => t.codigo === preferido) ? preferido : o.sugerido;
            selTipoComprobante.value = String(tipo);
            campoTipo.hidden = false;
            infoTipo.textContent =
                `Modo de prueba: podés elegir la clase de factura. Según la norma correspondería la Factura ${sugerida?.letra ?? ""}. `
                    + describirTratamientoIva(tipo);
        }
        else if (sugerida) {
            infoTipo.textContent =
                `Se emitirá Factura ${sugerida.letra} (cód. ${sugerida.codigo}): ${sugerida.descripcion}. `
                    + describirTratamientoIva(tipo);
        }
        tipoComprobanteActual = tipo;
    }
    catch (error) {
        tipoComprobanteActual = null;
        infoTipo.className = "info-tipo advertencia";
        infoTipo.textContent = mensajeDeError(error);
    }
    renderRenglones(); // el IVA de los renglones depende del tipo
}
// La condición IVA manda: si el cliente elegido tiene otra condición, se vuelve a Consumidor Final
selCondicionIva.addEventListener("change", () => {
    if (clienteForm
        && clienteForm.condicionIvaId != null
        && String(clienteForm.condicionIvaId) !== selCondicionIva.value) {
        clienteForm = null;
        inClienteForm.value = TEXTO_CONSUMIDOR_FINAL;
    }
    void actualizarTipoComprobante();
});
selTipoComprobante.addEventListener("change", () => {
    void actualizarTipoComprobante(Number(selTipoComprobante.value));
});
// ---------- Formulario de factura ----------
async function abrirFormulario(factura) {
    facturaEditandoId = factura ? factura.id : null;
    tituloFactura.textContent = factura ? `Editar borrador #${factura.id}` : "Nueva factura";
    [selCondicionIva, selPuntoVenta, selTipoMoneda, selListaPrecio].forEach((s) => {
        s.selectedIndex = 0;
        autoseleccionarUnica(s);
    });
    inObservaciones.value = factura?.observaciones ?? "";
    if (factura) {
        clienteForm = factura.clienteId === null
            ? null
            : { id: factura.clienteId, texto: factura.clienteDenominacion };
        inClienteForm.value = clienteForm ? clienteForm.texto : TEXTO_CONSUMIDOR_FINAL;
        selCondicionIva.value = String(factura.condicionIvaId);
        selPuntoVenta.value = String(factura.puntoVentaId);
        selTipoMoneda.value = String(factura.tipoMonedaId);
        if (factura.listaPrecioId)
            selListaPrecio.value = String(factura.listaPrecioId);
        renglones = factura.detalles.map((d) => ({
            listaPrecioArticuloId: d.listaPrecioArticuloId,
            articuloId: d.articuloId,
            codigo: d.codigo,
            denominacion: d.denominacion,
            precioNeto: d.precioUnitario,
            cantidad: d.cantidad
        }));
    }
    else {
        clienteForm = null;
        inClienteForm.value = TEXTO_CONSUMIDOR_FINAL;
        renglones = [];
        if (selListaPrecio.options.length > 1)
            selListaPrecio.selectedIndex = 1; // Minorista por defecto
    }
    listaVigenteId = selListaPrecio.value;
    renderRenglones();
    seccionFactura.hidden = false;
    seccionFactura.scrollIntoView({ behavior: "smooth", block: "start" });
    if (factura) {
        await actualizarTipoComprobante(factura.tipoComprobante);
        // Al guardar se recalcula con el precio vigente: se muestra ya con esos precios
        if (selListaPrecio.value)
            await repreciar(Number(selListaPrecio.value));
    }
    else {
        await aplicarCliente(null); // alta nueva: Consumidor Final por defecto
    }
}
function cerrarFormulario() {
    seccionFactura.hidden = true;
    facturaEditandoId = null;
    renglones = [];
}
el("btnNueva").addEventListener("click", () => {
    limpiarMensaje();
    void abrirFormulario();
});
el("btnCancelar").addEventListener("click", cerrarFormulario);
formFactura.addEventListener("submit", async (e) => {
    e.preventDefault(); // el navegador ya validó los campos required
    limpiarMensaje();
    if (renglones.length === 0) {
        mostrarMensaje("Agregá al menos un artículo a la factura", "error");
        return;
    }
    const request = {
        clienteId: clienteForm ? clienteForm.id : null,
        condicionIvaId: Number(selCondicionIva.value),
        puntoVentaId: Number(selPuntoVenta.value),
        tipoMonedaId: Number(selTipoMoneda.value),
        listaPrecioId: Number(selListaPrecio.value),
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
// ---------- Listado de facturas ----------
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
    // Solo se muestran las acciones que corresponden al estado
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
// ---------- Filtros ----------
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
        // Si se borró el último ítem de la última página, se retrocede una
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
// ---------- Acciones del listado ----------
async function editar(id) {
    const factura = await service.obtenerFactura(id);
    limpiarMensaje();
    await abrirFormulario(factura);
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
        void buscar(0); // por si ARCA rechazó y el motivo quedó guardado en la fila
    }
    finally {
        target.disabled = false;
    }
});
// ---------- Alta de cliente ----------
const dlgNuevoCliente = el("dlgNuevoCliente");
const formNuevoCliente = el("formNuevoCliente");
const ncDenominacion = el("ncDenominacion");
const ncDocumento = el("ncDocumento");
const ncCondicionIva = el("ncCondicionIva");
const ncEmail = el("ncEmail");
const ncTelefono = el("ncTelefono");
const ncCalle = el("ncCalle");
const ncNumeroCalle = el("ncNumeroCalle");
const ncError = el("ncError");
const btnGuardarCliente = el("btnGuardarCliente");
function copiarOpciones(origen, destino) {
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
    const request = {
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
        const c = await service.crearCliente(request);
        dlgNuevoCliente.close();
        dlgCliente.close();
        // El cliente recién creado queda seleccionado en la factura
        await aplicarCliente({
            id: c.id,
            texto: `${c.denominacion} (${c.cuitCuil})`,
            condicionIvaId: c.condicionIvaId
        });
        mostrarMensaje(`Cliente “${c.denominacion}” creado y seleccionado`, "ok");
    }
    catch (error) {
        ncError.textContent = mensajeDeError(error);
        ncError.hidden = false;
    }
    finally {
        btnGuardarCliente.disabled = false;
        btnGuardarCliente.textContent = "Guardar cliente";
    }
});
// ---------- Catálogos ----------
async function cargarCatalogos() {
    const [iva, puntos, monedas, listas, consumidor, rubros] = await Promise.allSettled([
        service.obtenerCondicionesIva(),
        service.obtenerPuntosVenta(),
        service.obtenerTiposMoneda(),
        service.obtenerListasPrecio(),
        service.obtenerConsumidorFinal(),
        service.obtenerRubros()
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
    // Listas (contexto comercial): Compra Minorista / Compra Mayorista
    if (listas.status === "fulfilled") {
        llenarSelect(selListaPrecio, listas.value.map((l) => ({ id: l.id, descripcion: l.descripcion })), "Seleccioná el tipo de venta");
    }
    else {
        selListaPrecio.replaceChildren(new Option("Error al cargar listas de precios", ""));
        fallos.push(`listas de precios: ${mensajeDeError(listas.reason)}`);
    }
    if (rubros.status === "fulfilled") {
        selRubroModal.replaceChildren(new Option("Todas las categorías", "0"), ...rubros.value.map((r) => new Option(r.descripcion, String(r.id))));
    }
    else {
        fallos.push(`categorías: ${mensajeDeError(rubros.reason)}`);
    }
    if (consumidor.status === "fulfilled") {
        condicionConsumidorFinalId = consumidor.value.condicionIvaId;
    }
    else {
        fallos.push(`consumidor final: ${mensajeDeError(consumidor.reason)}`);
    }
    if (fallos.length > 0) {
        mostrarMensaje(`No se pudieron cargar: ${fallos.join(" | ")}`, "error");
    }
}
void buscar(0);
void cargarCatalogos();
//# sourceMappingURL=app.js.map