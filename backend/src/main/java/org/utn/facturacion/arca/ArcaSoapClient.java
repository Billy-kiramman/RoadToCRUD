package org.utn.facturacion.arca;

import org.springframework.stereotype.Component;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.Security;
import java.time.Duration;

@Component
public class ArcaSoapClient {

    static {

        String actual = Security.getProperty("jdk.tls.disabledAlgorithms");
        if (actual != null) {
            Security.setProperty("jdk.tls.disabledAlgorithms",
                    actual.replaceAll("DH keySize < \\d+,?\\s*", ""));
        }
    }

    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(15))
            .build();

    public String post(String url, String soapAction, String xml) {
        try {
            HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                    .timeout(Duration.ofSeconds(45))
                    .header("Content-Type", "text/xml; charset=utf-8")
                    .header("SOAPAction", "\"" + soapAction + "\"")
                    .POST(HttpRequest.BodyPublishers.ofString(xml, StandardCharsets.UTF_8))
                    .build();

            HttpResponse<String> respuesta = http.send(request,
                    HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));

            if (respuesta.statusCode() >= 400) {
                throw new ArcaException("ARCA respondió HTTP " + respuesta.statusCode() + ": "
                        + ArcaXml.faultString(respuesta.body()), null);
            }
            return respuesta.body();
        } catch (IOException e) {
            throw new ArcaException("No se pudo comunicar con ARCA: " + e.getMessage(), e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ArcaException("La comunicación con ARCA fue interrumpida", e);
        }
    }
}
