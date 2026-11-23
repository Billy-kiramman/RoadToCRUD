package org.utn.facturacion.arca;

import lombok.RequiredArgsConstructor;
import org.bouncycastle.asn1.pkcs.PrivateKeyInfo;
import org.bouncycastle.cert.jcajce.JcaCertStore;
import org.bouncycastle.cms.CMSProcessableByteArray;
import org.bouncycastle.cms.CMSSignedData;
import org.bouncycastle.cms.CMSSignedDataGenerator;
import org.bouncycastle.cms.jcajce.JcaSignerInfoGeneratorBuilder;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.bouncycastle.openssl.PEMKeyPair;
import org.bouncycastle.openssl.PEMParser;
import org.bouncycastle.openssl.jcajce.JcaPEMKeyConverter;
import org.bouncycastle.operator.ContentSigner;
import org.bouncycastle.operator.jcajce.JcaContentSignerBuilder;
import org.bouncycastle.operator.jcajce.JcaDigestCalculatorProviderBuilder;
import org.springframework.stereotype.Service;
import org.w3c.dom.Document;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.PrivateKey;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Base64;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ArcaWsaaService {

    private static final BouncyCastleProvider BC = new BouncyCastleProvider();
    private static final ZoneId ZONA = ZoneId.of("America/Argentina/Buenos_Aires");
    private static final DateTimeFormatter FORMATO = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ssXXX");
    private static final Path ARCHIVO_TA = Path.of(System.getProperty("java.io.tmpdir"), "arca-wsfe-ta.xml");

    public record Ticket(String token, String sign, OffsetDateTime expira) {}

    private final ArcaProperties props;
    private final ArcaSoapClient soap;
    private Ticket ticket;

    public synchronized Ticket obtenerTicket() {
        if (!vigente(ticket)) {
            ticket = leerDeDisco();
        }
        if (!vigente(ticket)) {
            ticket = pedirTicket();
        }
        return ticket;
    }

    private boolean vigente(Ticket t) {
        return t != null && t.expira().isAfter(OffsetDateTime.now().plusMinutes(5));
    }

    private Ticket leerDeDisco() {
        try {
            if (Files.exists(ARCHIVO_TA)) {
                return desdeXml(Files.readString(ARCHIVO_TA, StandardCharsets.UTF_8));
            }
        } catch (Exception ignorada) {
            // si el archivo está dañado se pide un ticket nuevo
        }
        return null;
    }

    private Ticket pedirTicket() {
        try {
            ZonedDateTime ahora = ZonedDateTime.now(ZONA);
            String tra = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>" +
                    "<loginTicketRequest version=\"1.0\"><header>" +
                    "<uniqueId>" + (System.currentTimeMillis() / 1000) + "</uniqueId>" +
                    "<generationTime>" + ahora.minusMinutes(5).format(FORMATO) + "</generationTime>" +
                    "<expirationTime>" + ahora.plusMinutes(10).format(FORMATO) + "</expirationTime>" +
                    "</header><service>wsfe</service></loginTicketRequest>";

            String cms = Base64.getEncoder().encodeToString(firmar(tra));

            String envelope = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>" +
                    "<soapenv:Envelope xmlns:soapenv=\"http://schemas.xmlsoap.org/soap/envelope/\" " +
                    "xmlns:wsaa=\"http://wsaa.view.sua.dvadac.desein.afip.gov\">" +
                    "<soapenv:Header/><soapenv:Body><wsaa:loginCms><wsaa:in0>" + cms +
                    "</wsaa:in0></wsaa:loginCms></soapenv:Body></soapenv:Envelope>";

            String respuesta = soap.post(props.getWsaaUrl(), "", envelope);


            String interno = ArcaXml.primero(ArcaXml.parse(respuesta), "loginCmsReturn");
            if (interno == null) {
                throw new ArcaException("WSAA no devolvió un ticket de acceso", null);
            }
            Files.writeString(ARCHIVO_TA, interno, StandardCharsets.UTF_8);
            return desdeXml(interno);
        } catch (ArcaException e) {
            throw e;
        } catch (Exception e) {
            throw new ArcaException("No se pudo autenticar en ARCA (revisá certificado, clave y reloj de la PC): "
                    + e.getMessage(), e);
        }
    }

    private Ticket desdeXml(String xml) {
        Document d = ArcaXml.parse(xml);
        return new Ticket(
                ArcaXml.primero(d, "token"),
                ArcaXml.primero(d, "sign"),
                OffsetDateTime.parse(ArcaXml.primero(d, "expirationTime")));
    }

    private byte[] firmar(String tra) throws Exception {
        PrivateKey clave = cargarClave(Path.of(props.getClavePrivadaPath()));
        X509Certificate cert = cargarCertificado(Path.of(props.getCertificadoPath()));

        ContentSigner firmante = new JcaContentSignerBuilder("SHA256withRSA").setProvider(BC).build(clave);
        CMSSignedDataGenerator gen = new CMSSignedDataGenerator();
        gen.addSignerInfoGenerator(new JcaSignerInfoGeneratorBuilder(
                new JcaDigestCalculatorProviderBuilder().setProvider(BC).build())
                .build(firmante, cert));
        gen.addCertificates(new JcaCertStore(List.of(cert)));

        CMSSignedData firmado = gen.generate(
                new CMSProcessableByteArray(tra.getBytes(StandardCharsets.UTF_8)), true);
        return firmado.getEncoded();
    }

    private PrivateKey cargarClave(Path ruta) throws Exception {
        try (PEMParser parser = new PEMParser(Files.newBufferedReader(ruta))) {
            Object obj = parser.readObject();
            JcaPEMKeyConverter conversor = new JcaPEMKeyConverter().setProvider(BC);
            if (obj instanceof PEMKeyPair par) return conversor.getKeyPair(par).getPrivate();
            if (obj instanceof PrivateKeyInfo info) return conversor.getPrivateKey(info);
            throw new IllegalArgumentException("Formato de clave privada no soportado");
        }
    }

    private X509Certificate cargarCertificado(Path ruta) throws Exception {
        try (InputStream in = Files.newInputStream(ruta)) {
            return (X509Certificate) CertificateFactory.getInstance("X.509").generateCertificate(in);
        }
    }
}