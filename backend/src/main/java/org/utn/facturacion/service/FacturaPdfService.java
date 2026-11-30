package org.utn.facturacion.service;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import com.lowagie.text.*;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.utn.facturacion.arca.ArcaFacturacionService;
import org.utn.facturacion.arca.ArcaFacturacionService.Documento;
import org.utn.facturacion.arca.ArcaProperties;
import org.utn.facturacion.entity.Articulo;
import org.utn.facturacion.entity.Cliente;
import org.utn.facturacion.entity.FacturaVenta;
import org.utn.facturacion.entity.FacturaVentaDetalle;
import org.utn.facturacion.exception.ResourceNotFoundException;
import org.utn.facturacion.repository.FacturaVentaRepository;

import java.io.ByteArrayOutputStream;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.text.NumberFormat;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Date;
import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class FacturaPdfService {

    private static final Font TITULO = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 13);
    private static final Font NEGRITA = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9);
    private static final Font NORMAL = FontFactory.getFont(FontFactory.HELVETICA, 9);
    private static final Font LETRA = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 28);
    private static final Font CHICA = FontFactory.getFont(FontFactory.HELVETICA, 7);

    private final FacturaVentaRepository facturaVentaRepository;
    private final ArcaProperties props;

    @Transactional(readOnly = true)
    public byte[] generar(Long id) {
        FacturaVenta f = facturaVentaRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Factura " + id + " no encontrada"));

        if (f.getCae() == null || f.getCae().isBlank() || f.getNumero() == null) {
            throw new IllegalStateException("Solo se puede imprimir una factura informada a ARCA (con número y CAE)");
        }

        try {
            Document doc = new Document(PageSize.A4, 30, 30, 30, 30);
            ByteArrayOutputStream salida = new ByteArrayOutputStream();
            PdfWriter.getInstance(doc, salida);
            doc.open();

            int tipo = f.getTipoComprobante() == null ? 11 : f.getTipoComprobante();

            doc.add(cabecera(f, tipo));
            doc.add(espacio());
            doc.add(datosCliente(f));
            doc.add(espacio());
            doc.add(tablaDetalle(f, tipo));
            doc.add(espacio());
            doc.add(totales(f, tipo));
            doc.add(espacio());
            doc.add(pie(f, tipo));

            doc.close();
            return salida.toByteArray();
        } catch (Exception e) {
            throw new IllegalStateException("No se pudo generar el PDF: " + e.getMessage(), e);
        }
    }


    private PdfPTable cabecera(FacturaVenta f, int tipo) {
        PdfPTable t = new PdfPTable(new float[]{45, 10, 45});
        t.setWidthPercentage(100);

        PdfPCell emisor = new PdfPCell();
        emisor.setPadding(6);
        emisor.addElement(new Paragraph(props.getRazonSocial(), TITULO));
        emisor.addElement(new Paragraph("Domicilio: " + props.getDomicilio(), NORMAL));
        emisor.addElement(new Paragraph("Condición frente al IVA: "
                + (props.esMonotributo() ? "Responsable Monotributo" : "IVA Responsable Inscripto"), NORMAL));

        PdfPCell centro = new PdfPCell();
        centro.setPadding(4);
        Paragraph letra = new Paragraph(letra(tipo), LETRA);
        letra.setAlignment(Element.ALIGN_CENTER);
        Paragraph codigo = new Paragraph(String.format("COD. %03d", tipo), CHICA);
        codigo.setAlignment(Element.ALIGN_CENTER);
        centro.addElement(letra);
        centro.addElement(codigo);

        PdfPCell datos = new PdfPCell();
        datos.setPadding(6);
        datos.addElement(new Paragraph("FACTURA " + letra(tipo), TITULO));
        datos.addElement(new Paragraph("Nº " + numero(f.getPuntoVenta().getNumero(), f.getNumero()), NEGRITA));
        datos.addElement(new Paragraph("Fecha de emisión: " + fecha(f.getFechaEmision()), NORMAL));
        datos.addElement(new Paragraph("CUIT: " + props.getCuit(), NORMAL));
        datos.addElement(new Paragraph("Ingresos Brutos: " + props.getIngresosBrutos(), NORMAL));
        datos.addElement(new Paragraph("Inicio de actividades: " + props.getInicioActividades(), NORMAL));

        t.addCell(emisor);
        t.addCell(centro);
        t.addCell(datos);
        return t;
    }

    private PdfPTable datosCliente(FacturaVenta f) {
        Cliente c = f.getCliente();

        String nombre = c == null ? "A CONSUMIDOR FINAL" : c.getDenominacion();
        String documento = c == null ? "-" : c.getCuitCuil();
        String domicilio = (c == null || c.getDomicilio() == null) ? "-"
                : c.getDomicilio().getNombreCalle() + " " + c.getDomicilio().getNumeroCalle();

        PdfPTable t = new PdfPTable(2);
        t.setWidthPercentage(100);
        t.addCell(celda("Cliente: " + nombre, NORMAL, Element.ALIGN_LEFT, Rectangle.BOX));
        t.addCell(celda("CUIT/CUIL/DNI: " + documento, NORMAL, Element.ALIGN_LEFT, Rectangle.BOX));
        t.addCell(celda("Domicilio: " + domicilio, NORMAL, Element.ALIGN_LEFT, Rectangle.BOX));
        t.addCell(celda("Condición IVA: " + f.getCondicionIva().getDenominacion(),
                NORMAL, Element.ALIGN_LEFT, Rectangle.BOX));
        return t;
    }

    private PdfPTable tablaDetalle(FacturaVenta f, int tipo) {
        boolean discrimina = tipo == 1;       // Factura A
        boolean ivaIncluido = tipo == 6;      // Factura B: precio unitario con IVA contenido

        List<String> titulos = discrimina
                ? List.of("Código", "Descripción", "Cant.", "Precio unit.", "Neto", "IVA 21%", "Subtotal")
                : List.of("Código", "Descripción", "Cant.", "Precio unit.", "Subtotal");
        float[] anchos = discrimina
                ? new float[]{10, 32, 8, 14, 12, 11, 13}
                : new float[]{12, 44, 9, 17, 18};

        PdfPTable t = new PdfPTable(anchos);
        t.setWidthPercentage(100);
        t.setHeaderRows(1);

        for (String titulo : titulos) {
            PdfPCell c = celda(titulo, NEGRITA, Element.ALIGN_CENTER, Rectangle.BOX);
            c.setBackgroundColor(new java.awt.Color(227, 243, 234));
            t.addCell(c);
        }

        for (FacturaVentaDetalle d : f.getDetalles()) {
            List<String> fila = new ArrayList<>();
            Articulo art = d.getListaPrecioArticulo().getArticulo();
            double cant = d.getCantidad();

            fila.add(art.getCodigo());
            fila.add(d.getDescripcion() != null ? d.getDescripcion() : art.getDenominacion());
            fila.add(String.valueOf((long) cant));
            fila.add(dinero(ivaIncluido && cant > 0 ? d.getImporteSubtotal() / cant : d.getPrecioUnitario()));
            if (discrimina) {
                fila.add(dinero(d.getImporteNeto()));
                fila.add(dinero(d.getImporteIva()));
            }
            fila.add(dinero(d.getImporteSubtotal()));

            for (int i = 0; i < fila.size(); i++) {
                int alineacion = i >= 2 ? Element.ALIGN_RIGHT : Element.ALIGN_LEFT;
                t.addCell(celda(fila.get(i), NORMAL, alineacion, Rectangle.BOX));
            }
        }
        return t;
    }

    private PdfPTable totales(FacturaVenta f, int tipo) {
        PdfPTable t = new PdfPTable(new float[]{70, 30});
        t.setWidthPercentage(100);

        double neto = f.getDetalles().stream().mapToDouble(FacturaVentaDetalle::getImporteNeto).sum();
        double iva = f.getDetalles().stream().mapToDouble(FacturaVentaDetalle::getImporteIva).sum();

        if (tipo == 1) {   // Factura A: IVA discriminado
            t.addCell(celda("Importe neto gravado:", NORMAL, Element.ALIGN_RIGHT, Rectangle.NO_BORDER));
            t.addCell(celda("$ " + dinero(neto), NORMAL, Element.ALIGN_RIGHT, Rectangle.NO_BORDER));
            t.addCell(celda("IVA 21%:", NORMAL, Element.ALIGN_RIGHT, Rectangle.NO_BORDER));
            t.addCell(celda("$ " + dinero(iva), NORMAL, Element.ALIGN_RIGHT, Rectangle.NO_BORDER));
        }
        t.addCell(celda("IMPORTE TOTAL:", NEGRITA, Element.ALIGN_RIGHT, Rectangle.NO_BORDER));
        t.addCell(celda("$ " + dinero(f.getImporteTotal()), NEGRITA, Element.ALIGN_RIGHT, Rectangle.NO_BORDER));

        if (tipo == 6) {   // Factura B: el precio incluye el IVA, que se informa como contenido
            t.addCell(celda("Régimen de Transparencia Fiscal al Consumidor (Ley 27.743) - IVA contenido:",
                    CHICA, Element.ALIGN_RIGHT, Rectangle.NO_BORDER));
            t.addCell(celda("$ " + dinero(iva), CHICA, Element.ALIGN_RIGHT, Rectangle.NO_BORDER));
        }
        return t;
    }

    private PdfPTable pie(FacturaVenta f, int tipo) throws Exception {
        PdfPTable t = new PdfPTable(new float[]{25, 75});
        t.setWidthPercentage(100);

        Image qr = Image.getInstance(generarQr(f, tipo));
        qr.scaleToFit(95, 95);
        PdfPCell celdaQr = new PdfPCell(qr, false);
        celdaQr.setBorder(Rectangle.NO_BORDER);
        celdaQr.setPadding(4);
        t.addCell(celdaQr);

        PdfPCell info = new PdfPCell();
        info.setBorder(Rectangle.NO_BORDER);
        info.setPadding(4);
        info.addElement(new Paragraph("CAE Nº: " + f.getCae(), NEGRITA));
        info.addElement(new Paragraph("Fecha de Vto. de CAE: " + fecha(f.getCaeFechaVencimiento()), NEGRITA));
        info.addElement(new Paragraph("Comprobante autorizado por ARCA", CHICA));

        if ("ANULADA".equals(f.getEstado()) && f.getNcNumero() != null) {
            Paragraph anulada = new Paragraph(
                    "COMPROBANTE ANULADO — Nota de Crédito Nº "
                            + numero(f.getPuntoVenta().getNumero(), f.getNcNumero())
                            + " · CAE " + f.getNcCae()
                            + " · Vto " + fecha(f.getNcCaeFechaVencimiento()),
                    FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9, java.awt.Color.RED));
            anulada.setSpacingBefore(6);
            info.addElement(anulada);
        }
        if (f.getObservaciones() != null && !f.getObservaciones().isBlank()) {
            info.addElement(new Paragraph("Observaciones: " + f.getObservaciones(), NORMAL));
        }
        t.addCell(info);
        return t;
    }


    private byte[] generarQr(FacturaVenta f, int tipo) throws Exception {
        Documento doc = ArcaFacturacionService.documentoDe(f.getCliente());
        String fechaIso = new SimpleDateFormat("yyyy-MM-dd").format(f.getFechaEmision());

        String json = String.format(Locale.ROOT,
                "{\"ver\":1,\"fecha\":\"%s\",\"cuit\":%d,\"ptoVta\":%d,\"tipoCmp\":%d,\"nroCmp\":%d," +
                        "\"importe\":%.2f,\"moneda\":\"PES\",\"ctz\":1,\"tipoDocRec\":%d,\"nroDocRec\":%d," +
                        "\"tipoCodAut\":\"E\",\"codAut\":%s}",
                fechaIso, props.getCuit(), f.getPuntoVenta().getNumero(), tipo, f.getNumero(),
                f.getImporteTotal(), doc.tipo(), doc.numero(), f.getCae());

        String base64 = Base64.getEncoder().encodeToString(json.getBytes(StandardCharsets.UTF_8));
        String url = "https://www.afip.gob.ar/fe/qr/?p=" + URLEncoder.encode(base64, StandardCharsets.UTF_8);

        BitMatrix matriz = new QRCodeWriter().encode(url, BarcodeFormat.QR_CODE, 240, 240);
        ByteArrayOutputStream png = new ByteArrayOutputStream();
        MatrixToImageWriter.writeToStream(matriz, "PNG", png);
        return png.toByteArray();
    }


    private PdfPCell celda(String texto, Font fuente, int alineacion, int borde) {
        PdfPCell c = new PdfPCell(new Phrase(texto == null ? "" : texto, fuente));
        c.setHorizontalAlignment(alineacion);
        c.setBorder(borde);
        c.setPadding(4);
        return c;
    }

    private Paragraph espacio() {
        return new Paragraph(" ", CHICA);
    }

    private String letra(int tipo) {
        return switch (tipo) {
            case 1 -> "A";
            case 6 -> "B";
            default -> "C";
        };
    }

    private String numero(int puntoVenta, long numero) {
        return String.format("%04d-%08d", puntoVenta, numero);
    }

    private String fecha(Date fecha) {
        return fecha == null ? "-" : new SimpleDateFormat("dd/MM/yyyy").format(fecha);
    }

    private String dinero(double valor) {
        NumberFormat nf = NumberFormat.getNumberInstance(Locale.forLanguageTag("es-AR"));
        nf.setMinimumFractionDigits(2);
        nf.setMaximumFractionDigits(2);
        return nf.format(valor);
    }
}