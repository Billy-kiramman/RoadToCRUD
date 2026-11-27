import { ApiError, FacturaService } from "./service/FacturaService.js";
import { SelectorModal, renderPaginador } from "./ui/componentes.js";
const IVA = 0.21;
const TAMANIO_PAGINA = 10;
const TEXTO_CONSUMIDOR_FINAL = "Consumidor Final (sin identificar)";
const service = new FacturaService();
const formatoNumero = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
let renglones = [];
let facturaEditandoId = null;
let facturaResaltadaId = null;
let clienteForm = null; // null = Consumidor Final
let clienteFiltro = null;
let condicionConsumidorFinalId = null;
let destinoCliente = "form";
let ultimaBusqueda = 0;
const descuentoPorLista = new Map();
const nombrePorLista = new Map();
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
const spanDescuento = el("totalDescuento");
const spanNeto = el("totalNeto");
const spanIva = el("totalIva");
const spanTotal = el("totalGeneral");
const btnGuardar = el("btnGuardarFactura");
const selListaModal = el("listaModal");
const selRubroModal = el("rubroModal");
const contadorModal = el("contadorModal");
const tbodyItems = el("tablaItems");
const tbodyFacturas = el("tablaFacturas");
const navPaginador = el("paginador");
const resumen = el("resumenListado");
const divMensajes = el("mensajes");
const dlgCliente = el("dlgCliente");
const btnNuevoCliente = el("btnNuevoCliente");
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
            condicionIvaId: c.condicionIvaId,
            listaPrecioId: c.listaPrecioId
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
const selectorArticulos = new SelectorModal({
    dialog: el("dlgArticulo"),
    formBusqueda: el("formBuscarArticulo"),
    inputTexto: el("textoArticulo"),
    tbody: el("tablaArticulos"),
    paginador: el("paginadorArticulos"),
    columnas: 5,
    cerrarAlElegir: false,
    textoBoton: "Agregar",
    buscar: (texto, pagina) => service.buscarArticulos(Number(selListaPrecio.value), Number(selRubroModal.value), texto, pagina),
    celdas: (a) => [a.codigo, a.denominacion, a.rubro, `$ ${formatoNumero.format(a.precioVenta)}`],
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
el("btnClienteCF").addEventListener("click", () => void aplicarCliente(null));
function actualizarContadorModal() {
    const unidades = renglones.reduce((acc, r) => acc + (r.cantidad || 0), 0);
    contadorModal.textContent = renglones.length === 0
        ? "Todavía no agregaste artículos a la factura."
        : `En la factura: ${renglones.length} renglón${renglones.length === 1 ? "" : "es"} · ${unidades} unidades.`;
}
function abrirModalArticulos() {
    if (!selListaPrecio.value) {
        mostrarMensaje("Elegí primero el tipo de venta", "error");
        selListaPrecio.focus();
        return;
    }
    selListaModal.replaceChildren(...Array.from(selListaPrecio.options)
        .filter((o) => o.value !== "")
        .map((o) => new Option(o.text, o.value)));
    selListaModal.value = selListaPrecio.value;
    selRubroModal.value = "0";
    actualizarContadorModal();
    selectorArticulos.abrir();
}
selRubroModal.addEventListener("change", () => selectorArticulos.recargar());
selListaModal.addEventListener("change", () => {
    selListaPrecio.value = selListaModal.value; // la lista de la ventana y la del formulario van juntas
    selectorArticulos.recargar();
});
el("btnAgregarItem").addEventListener("click", abrirModalArticulos);
function agregarArticulo(a) {
    const existente = renglones.find((r) => r.listaPrecioArticuloId === a.id);
    if (existente) {
        existente.cantidad += 1;
    }
    else {
        renglones.push({
            listaPrecioArticuloId: a.id,
            listaPrecioId: a.listaPrecioId,
            articuloId: a.articuloId,
            codigo: a.codigo,
            denominacion: a.denominacion,
            precioVenta: a.precioVenta,
            cantidad: 1
        });
    }
    renderRenglones();
    actualizarContadorModal();
}
function descuentoDe(r) {
    return descuentoPorLista.get(r.listaPrecioId) ?? 0;
}
function brutoRenglon(r) {
    return r.precioVenta * (r.cantidad || 0);
}
function netoRenglon(r) {
    const bruto = brutoRenglon(r);
    return bruto - bruto * descuentoDe(r) / 100;
}
function actualizarTotales() {
    const subtotal = renglones.reduce((acc, r) => acc + brutoRenglon(r), 0);
    const neto = renglones.reduce((acc, r) => acc + netoRenglon(r), 0);
    spanSubtotal.textContent = formatoNumero.format(subtotal);
    spanDescuento.textContent = formatoNumero.format(subtotal - neto);
    spanNeto.textContent = formatoNumero.format(neto);
    spanIva.textContent = formatoNumero.format(neto * IVA);
    spanTotal.textContent = formatoNumero.format(neto * (1 + IVA));
}
function renderRenglones() {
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
        tr.append(celda(`${renglon.codigo} - ${renglon.denominacion}`), tdLista, tdCantidad, tdPrecio, tdDto, tdNeto, tdAccion);
        tbodyItems.appendChild(tr);
    });
    actualizarTotales();
}
async function cambiarListaRenglon(r, nuevaListaId) {
    try {
        const precios = await service.obtenerPrecios(nuevaListaId, [r.articuloId]);
        const p = precios.find((x) => x.articuloId === r.articuloId);
        if (!p) {
            mostrarMensaje(`“${r.denominacion}” no tiene precio vigente en ${nombrePorLista.get(nuevaListaId) ?? "esa lista"}`, "error");
            renderRenglones();
            return;
        }
        const otro = renglones.find((x) => x !== r && x.listaPrecioArticuloId === p.id);
        if (otro) {
            otro.cantidad += r.cantidad; // ya había un renglón igual: se suman
            renglones.splice(renglones.indexOf(r), 1);
        }
        else {
            r.listaPrecioArticuloId = p.id;
            r.listaPrecioId = p.listaPrecioId;
            r.precioVenta = p.precioVenta;
        }
        renderRenglones();
    }
    catch (error) {
        mostrarMensaje(mensajeDeError(error), "error");
        renderRenglones();
    }
}
async function aplicarListaATodos(listaId) {
    if (renglones.length === 0 || !listaId)
        return;
    try {
        const ids = Array.from(new Set(renglones.map((r) => r.articuloId)));
        const precios = await service.obtenerPrecios(listaId, ids);
        const porArticulo = new Map(precios.map((p) => [p.articuloId, p]));
        const sinPrecio = [];
        const resultado = [];
        for (const r of renglones) {
            const nuevo = porArticulo.get(r.articuloId);
            if (!nuevo) {
                sinPrecio.push(r.denominacion);
                resultado.push(r); // sin precio en la lista nueva: queda como estaba
                continue;
            }
            const existente = resultado.find((x) => x.listaPrecioArticuloId === nuevo.id);
            if (existente) {
                existente.cantidad += r.cantidad;
                continue;
            }
            r.listaPrecioArticuloId = nuevo.id;
            r.listaPrecioId = nuevo.listaPrecioId;
            r.precioVenta = nuevo.precioVenta;
            resultado.push(r);
        }
        renglones = resultado;
        renderRenglones();
        if (sinPrecio.length > 0) {
            mostrarMensaje(`Sin precio en ${nombrePorLista.get(listaId) ?? "esa lista"}, se mantuvieron como estaban: ${sinPrecio.join(", ")}`, "error");
        }
    }
    catch (error) {
        mostrarMensaje(mensajeDeError(error), "error");
    }
}
el("btnAplicarLista").addEventListener("click", () => {
    if (!selListaPrecio.value) {
        mostrarMensaje("Elegí primero el tipo de venta", "error");
        return;
    }
    void aplicarListaATodos(Number(selListaPrecio.value));
});
async function aplicarCliente(c) {
    clienteForm = c;
    inClienteForm.value = c ? c.texto : TEXTO_CONSUMIDOR_FINAL;
    const condicion = c ? c.condicionIvaId : condicionConsumidorFinalId;
    selCondicionIva.value = condicion ? String(condicion) : "";
    if (c?.listaPrecioId)
        selListaPrecio.value = String(c.listaPrecioId);
    await actualizarTipoComprobante();
}
async function actualizarTipoComprobante(preferido = null) {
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
            o.opciones.forEach((t) => selTipoComprobante.add(new Option(`Factura ${t.letra} (cód. ${t.codigo})`, String(t.codigo))));
            const deseado = preferido !== null && o.opciones.some((t) => t.codigo === preferido) ? preferido : o.sugerido;
            selTipoComprobante.value = String(deseado);
            campoTipo.hidden = false;
            infoTipo.textContent =
                `Modo de prueba: podés elegir la clase de factura. Según la norma correspondería la Factura ${sugerida?.letra ?? ""}.`;
        }
        else if (sugerida) {
            infoTipo.textContent = `Se emitirá Factura ${sugerida.letra} (cód. ${sugerida.codigo}): ${sugerida.descripcion}.`;
        }
    }
    catch (error) {
        infoTipo.className = "info-tipo advertencia";
        infoTipo.textContent = mensajeDeError(error);
    }
}
selCondicionIva.addEventListener("change", () => void actualizarTipoComprobante());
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
        renglones = factura.detalles.map((d) => ({
            listaPrecioArticuloId: d.listaPrecioArticuloId,
            listaPrecioId: d.listaPrecioId,
            articuloId: d.articuloId,
            codigo: d.codigo,
            denominacion: d.denominacion,
            precioVenta: d.precioUnitario,
            cantidad: d.cantidad
        }));
        if (renglones.length > 0)
            selListaPrecio.value = String(renglones[0].listaPrecioId);
    }
    else {
        clienteForm = null;
        inClienteForm.value = TEXTO_CONSUMIDOR_FINAL;
        renglones = [];
        if (selListaPrecio.options.length > 1)
            selListaPrecio.selectedIndex = 1;
    }
    renderRenglones();
    seccionFactura.hidden = false;
    seccionFactura.scrollIntoView({ behavior: "smooth", block: "start" });
    if (factura) {
        await actualizarTipoComprobante(factura.tipoComprobante);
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
    e.preventDefault();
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
        await aplicarCliente({
            id: c.id,
            texto: `${c.denominacion} (${c.cuitCuil})`,
            condicionIvaId: c.condicionIvaId,
            listaPrecioId: c.listaPrecioId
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
    if (listas.status === "fulfilled") {
        descuentoPorLista.clear();
        nombrePorLista.clear();
        listas.value.forEach((l) => {
            descuentoPorLista.set(l.id, l.descuento);
            nombrePorLista.set(l.id, l.descripcion);
        });
        llenarSelect(selListaPrecio, listas.value.map((l) => ({
            id: l.id,
            descripcion: l.descuento > 0 ? `${l.descripcion} (${l.descuento} % de descuento)` : l.descripcion
        })), "Seleccioná el tipo de venta");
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