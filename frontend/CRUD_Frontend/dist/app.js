import { FacturaService } from "./service/FacturaService.js";
const service = new FacturaService();
let detalles = [];
function renderItems() {
    const tablaItems = document.getElementById("tablaItems");
    if (!tablaItems) {
        return;
    }
    tablaItems.innerHTML = "";
    detalles.forEach((detalle) => {
        tablaItems.innerHTML += `
            <tr>
                <td>${detalle.articuloId}</td>
                <td>${detalle.cantidad}</td>
            </tr>
        `;
    });
}
function renderFacturas(lista) {
    const tablaFacturas = document.getElementById("tablaFacturas");
    if (!tablaFacturas) {
        return;
    }
    tablaFacturas.innerHTML = "";
    lista.forEach((factura) => {
        tablaFacturas.innerHTML += `
            <tr>
                <td>${factura.numeroFactura}</td>
                <td>${factura.fechaEmision}</td>
                <td>${factura.clienteDenominacion}</td>
                <td>${factura.condicionIva}</td>
                <td>${factura.puntoVentaDescripcion}</td>
                <td>${factura.importeTotal}</td>
                <td>${factura.cantidadItems}</td>
            </tr>
        `;
    });
}
async function cargarFacturas() {
    try {
        const facturas = await service.obtenerFacturas();
        console.log(facturas);
        renderFacturas(facturas);
    }
    catch (error) {
        console.error(error);
    }
}
const btnAgregarItem = document.getElementById("btnAgregarItem");
if (btnAgregarItem) {
    btnAgregarItem.addEventListener("click", () => {
        const articuloId = Number(prompt("ID Artículo"));
        const cantidad = Number(prompt("Cantidad"));
        if (isNaN(articuloId) ||
            isNaN(cantidad)) {
            return;
        }
        detalles.push({
            articuloId,
            cantidad
        });
        renderItems();
    });
}
cargarFacturas();
console.log("Frontend funcionando");
//# sourceMappingURL=app.js.map