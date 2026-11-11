package org.utn.facturacion.arca;

import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.NodeList;
import org.xml.sax.InputSource;

import javax.xml.parsers.DocumentBuilderFactory;
import java.io.StringReader;
import java.util.ArrayList;
import java.util.List;

final class ArcaXml {

    private ArcaXml() {}

    static Document parse(String xml) {
        try {
            DocumentBuilderFactory f = DocumentBuilderFactory.newInstance();
            f.setNamespaceAware(true);
            f.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
            return f.newDocumentBuilder().parse(new InputSource(new StringReader(xml)));
        } catch (Exception e) {
            throw new ArcaException("No se pudo interpretar la respuesta de ARCA", e);
        }
    }

    static String primero(Document d, String nombre) {
        NodeList l = d.getElementsByTagNameNS("*", nombre);
        return l.getLength() == 0 ? null : l.item(0).getTextContent();
    }

    static String ultimo(Document d, String nombre) {
        NodeList l = d.getElementsByTagNameNS("*", nombre);
        return l.getLength() == 0 ? null : l.item(l.getLength() - 1).getTextContent();
    }


    static String mensajes(Document d, String etiqueta) {
        NodeList lista = d.getElementsByTagNameNS("*", etiqueta);
        List<String> salida = new ArrayList<>();
        for (int i = 0; i < lista.getLength(); i++) {
            Element e = (Element) lista.item(i);
            salida.add("[" + hijo(e, "Code") + "] " + hijo(e, "Msg"));
        }
        return String.join(" | ", salida);
    }

    private static String hijo(Element e, String nombre) {
        NodeList l = e.getElementsByTagNameNS("*", nombre);
        return l.getLength() == 0 ? "" : l.item(0).getTextContent();
    }

    static String faultString(String xml) {
        try {
            String f = primero(parse(xml), "faultstring");
            if (f != null) return f;
        } catch (RuntimeException ignorada) {
            // el cuerpo no era XML: se devuelve recortado
        }
        return xml.length() > 300 ? xml.substring(0, 300) : xml;
    }
}