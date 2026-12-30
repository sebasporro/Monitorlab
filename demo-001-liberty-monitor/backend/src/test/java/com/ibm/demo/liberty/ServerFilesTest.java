package com.ibm.demo.liberty;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ServerFilesTest {

    @TempDir
    Path serverDir;

    private Path writeLog(String content) throws IOException {
        Path logs = Files.createDirectories(serverDir.resolve("logs"));
        return Files.writeString(logs.resolve("messages.log"), content);
    }

    @Test
    void tailReturnsOnlyTheLastLines() throws IOException {
        Path log = writeLog("one\ntwo\nthree\nfour\nfive\n");
        Map<String, Object> r = ServerFiles.tailLog(log.toString(), 2);
        assertEquals(true, r.get("available"));
        assertEquals(List.of("four", "five"), r.get("lines"));
        assertEquals(true, r.get("truncated"));
    }

    @Test
    void shortLogIsReturnedWholeAndNotTruncated() throws IOException {
        Path log = writeLog("a\nb\n");
        Map<String, Object> r = ServerFiles.tailLog(log.toString(), 300);
        assertEquals(List.of("a", "b"), r.get("lines"));
        assertEquals(false, r.get("truncated"));
    }

    @Test
    @SuppressWarnings("unchecked")
    void lineCountIsCapped() throws IOException {
        Path log = writeLog("x\n".repeat(ServerFiles.MAX_LINES + 50));
        Map<String, Object> r = ServerFiles.tailLog(log.toString(), 1_000_000);
        assertEquals(ServerFiles.MAX_LINES, ((List<String>) r.get("lines")).size());
    }

    @Test
    void missingOrUnconfiguredLogIsReportedWithAReason() {
        assertEquals(false, ServerFiles.tailLog(null, 10).get("available"));
        Map<String, Object> r = ServerFiles.tailLog(serverDir.resolve("logs/messages.log").toString(), 10);
        assertEquals(false, r.get("available"));
        assertTrue(r.get("reason").toString().contains("Cannot read"));
    }

    @Test
    void onlyLogFilesAreServed() throws IOException {
        Path other = Files.writeString(serverDir.resolve("secrets.txt"), "top secret");
        Map<String, Object> r = ServerFiles.tailLog(other.toString(), 10);
        assertEquals(false, r.get("available"));
        assertFalse(r.containsKey("lines"));
    }

    @Test
    void serverXmlIsFoundNextToTheLogsFolderAndSecretsAreMasked() throws IOException {
        Path log = writeLog("x\n");
        Files.writeString(serverDir.resolve("server.xml"),
                "<server>\n  <user name=\"monitor\" password=\"hunter2\"/>\n"
                        + "  <keyStore password=\"${env.KS_PASSWORD}\"/>\n</server>\n");
        Map<String, Object> r = ServerFiles.serverXml(log.toString());
        assertEquals(true, r.get("available"));
        String xml = r.get("content").toString();
        assertFalse(xml.contains("hunter2"));
        assertTrue(xml.contains("password=\"********\""));
        assertTrue(xml.contains("${env.KS_PASSWORD}"));
        assertTrue(xml.contains("name=\"monitor\""));
    }

    @Test
    void serverXmlUnavailableWhenMissing() throws IOException {
        Path log = writeLog("x\n");
        Map<String, Object> r = ServerFiles.serverXml(log.toString());
        assertEquals(false, r.get("available"));
        assertEquals(false, ServerFiles.serverXml("").get("available"));
    }

    @Test
    void redactionCoversAttributesAndElements() {
        String out = ServerFiles.redactSecrets(
                "<a clientSecret='abc' token=\"t\" other=\"keep\"/>\n<password>plain</password>\n<password>${pw}</password>");
        assertFalse(out.contains("abc"));
        assertFalse(out.contains("plain"));
        assertTrue(out.contains("other=\"keep\""));
        assertTrue(out.contains("<password>********</password>"));
        assertTrue(out.contains("<password>${pw}</password>"));
    }
}
