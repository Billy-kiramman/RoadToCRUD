package org.utn.facturacion.arca;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.w3c.dom.Document;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;

@Service
@RequiredArgsConstructor
public class ArcaWsfeService {

    private static final String NS = "http://ar.gov.afip.dif.FEV1/";
    private static final int ALICUOTA_21 = 5; // Id de alícuota 21% en ARCA

    private final ArcaProperties props;
    private final ArcaSoapClient soap;
    private final ArcaWsaaService wsaa;

    public long ultimoAutorizado(int ptoVta, int cbteTipo) {
        String cuerpo = auth() + "<ar:PtoVta>" + ptoVta + "</ar:PtoVta><ar:CbteTipo>" + cbteTipo + "</ar:CbteTipo>";
        Document d = ArcaXml.parse(soap.post(props.getWsfeUrl(), NS + "FECompUltimoAutorizado",
                envelope("FECompUltimoAutorizado", cuerpo)));

        String nro = ArcaXml.primero(d, "CbteNro");
        if (nro == null) {
            throw new ArcaException("ARCA no informó el último comprobante: " + ArcaXml.mensajes(d, "Err"), null);
        }
        return Long.parseLong(nro.trim());
    }

    public ArcaResultado solicitarCae(SolicitudCae s) {
        long numero = ultimoAutorizado(s.ptoVta(), s.cbteTipo()) + 1;

        StringBuilder det = new StringBuilder()
                .append("<ar:Concepto>1</ar:Concepto>")
                .append("<ar:DocTipo>").append(s.docTipo()).append("</ar:DocTipo>")
                .append("<ar:DocNro>").append(s.docNro()).append("</ar:DocNro>")
                .append("<ar:CbteDesde>").append(numero).append("</ar:CbteDesde>")
                .append("<ar:CbteHasta>").append(numero).append("</ar:CbteHasta>")
                .append("<ar:CbteFch>").append(s.fecha().format(DateTimeFormatter.BASIC_ISO_DATE)).append("</ar:CbteFch>")
                .append("<ar:ImpTotal>").append(imp(s.impTotal())).append("</ar:ImpTotal>")
                .append("<ar:ImpTotConc>0.00</ar:ImpTotConc>")
                .append("<ar:ImpNeto>").append(imp(s.impNeto())).append("</ar:ImpNeto>")
                .append("<ar:ImpOpEx>0.00</ar:ImpOpEx>")
                .append("<ar:ImpTrib>0.00</ar:ImpTrib>")
                .append("<ar:ImpIVA>").append(imp(s.impIva())).append("</ar:ImpIVA>")
                .append("<ar:MonId>").append(s.monId()).append("</ar:MonId>")
                .append("<ar:MonCotiz>").append(s.monCotiz().toPlainString()).append("</ar:MonCotiz>")
                .append("<ar:CondicionIVAReceptorId>").append(s.condicionIvaReceptor()).append("</ar:CondicionIVAReceptorId>");

        if (s.asocTipo() != null) {
            det.append("<ar:CbtesAsoc><ar:CbteAsoc>")
                    .append("<ar:Tipo>").append(s.asocTipo()).append("</ar:Tipo>")
                    .append("<ar:PtoVta>").append(s.asocPtoVta()).append("</ar:PtoVta>")
                    .append("<ar:Nro>").append(s.asocNro()).append("</ar:Nro>")
                    .append("</ar:CbteAsoc></ar:CbtesAsoc>");
        }
        if (s.impIva().signum() > 0) {
            det.append("<ar:Iva><ar:AlicIva>")
                    .append("<ar:Id>").append(ALICUOTA_21).append("</ar:Id>")
                    .append("<ar:BaseImp>").append(imp(s.impNeto())).append("</ar:BaseImp>")
                    .append("<ar:Importe>").append(imp(s.impIva())).append("</ar:Importe>")
                    .append("</ar:AlicIva></ar:Iva>");
        }

        String cuerpo = auth() +
                "<ar:FeCAEReq>" +
                "<ar:FeCabReq><ar:CantReg>1</ar:CantReg><ar:PtoVta>" + s.ptoVta() + "</ar:PtoVta>" +
                "<ar:CbteTipo>" + s.cbteTipo() + "</ar:CbteTipo></ar:FeCabReq>" +
                "<ar:FeDetReq><ar:FECAEDetRequest>" + det + "</ar:FECAEDetRequest></ar:FeDetReq>" +
                "</ar:FeCAEReq>";

        Document d = ArcaXml.parse(soap.post(props.getWsfeUrl(), NS + "FECAESolicitar",
                envelope("FECAESolicitar", cuerpo)));

        String errores = ArcaXml.mensajes(d, "Err");
        String observaciones = ArcaXml.mensajes(d, "Obs");
        String resultado = ArcaXml.ultimo(d, "Resultado");


        if (resultado == null) {
            throw new ArcaException("ARCA devolvió un error: " + (errores.isBlank() ? "respuesta vacía" : errores), null);
        }
        if ("A".equals(resultado)) {
            String cae = ArcaXml.primero(d, "CAE");
            LocalDate vto = LocalDate.parse(ArcaXml.primero(d, "CAEFchVto").trim(), DateTimeFormatter.BASIC_ISO_DATE);
            return new ArcaResultado(true, numero, cae, vto, observaciones);
        }
        String motivo = String.join(" | ", errores, observaciones).replaceAll("^ \\| | \\| $", "");
        return new ArcaResultado(false, numero, null, null, motivo.isBlank() ? "Rechazado sin detalle" : motivo);
    }

    private String auth() {
        ArcaWsaaService.Ticket t = wsaa.obtenerTicket();
        return "<ar:Auth><ar:Token>" + t.token() + "</ar:Token><ar:Sign>" + t.sign() +
                "</ar:Sign><ar:Cuit>" + props.getCuit() + "</ar:Cuit></ar:Auth>";
    }

    private String envelope(String metodo, String cuerpo) {
        return "<?xml version=\"1.0\" encoding=\"UTF-8\"?>" +
                "<soapenv:Envelope xmlns:soapenv=\"http://schemas.xmlsoap.org/soap/envelope/\" xmlns:ar=\"" + NS + "\">" +
                "<soapenv:Header/><soapenv:Body><ar:" + metodo + ">" + cuerpo + "</ar:" + metodo + ">" +
                "</soapenv:Body></soapenv:Envelope>";
    }

    private String imp(BigDecimal valor) {
        return valor.setScale(2, RoundingMode.HALF_UP).toPlainString();
    }
}