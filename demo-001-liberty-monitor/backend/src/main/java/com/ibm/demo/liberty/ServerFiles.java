package com.ibm.demo.liberty;

import java.io.IOException;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Read-only access to two files of the monitored Liberty server: the tail of messages.log and its
 * server.xml. Callers never pass a path: both files are derived from the configured messages.log
 * (server.xml is {@code <serverDir>/server.xml}, where serverDir is the parent of the logs folder),
 * so the API cannot be used to read arbitrary files.
 */
final class ServerFiles {

    static final int DEFAULT_LINES = 300;
    static final int MAX_LINES = 2000;
    /** Never read more than this from the end of the log, whatever its size. */
    static final int MAX_TAIL_BYTES = 1024 * 1024;

    private static final String REDACTED = "********";

    /** password="x", clientSecret='x', passphrase="x" ... Values that are ${variable} references are kept. */
    private static final Pattern SECRET_ATTRIBUTE = Pattern.compile(
            "(?i)(\\b[\\w.:-]*(?:password|passphrase|secret|token|apikey)[\\w.:-]*\\s*=\\s*)([\"'])(?!\\$\\{)(.*?)\\2");
    /** <password>x</password> */
    private static final Pattern SECRET_ELEMENT = Pattern.compile(
            "(?i)(<[\\w.:-]*(?:password|passphrase|secret|token|apikey)[\\w.:-]*>)(?!\\s*\\$\\{)([^<]+)(</)");

    private ServerFiles() {}

    static Map<String, Object> tailLog(String messagesLog, int requestedLines) {
        Map<String, Object> body = new LinkedHashMap<>();
        if (messagesLog == null || messagesLog.isBlank()) {
            return unavailable(body, "messages.log path is not configured. Set it in Connection Settings (the monitor must run on the Liberty host).");
        }
        Path file = Path.of(messagesLog).toAbsolutePath().normalize();
        body.put("path", file.toString());
        // The configured path is user-editable, so only ever serve log files.
        if (!file.getFileName().toString().toLowerCase().endsWith(".log")) {
            return unavailable(body, "Only *.log files are served.");
        }
        if (!Files.isRegularFile(file) || !Files.isReadable(file)) {
            return unavailable(body, "Cannot read " + file + " (missing or not readable).");
        }
        int maxLines = Math.max(1, Math.min(requestedLines <= 0 ? DEFAULT_LINES : requestedLines, MAX_LINES));
        try (RandomAccessFile raf = new RandomAccessFile(file.toFile(), "r")) {
            long size = raf.length();
            long start = Math.max(0, size - MAX_TAIL_BYTES);
            byte[] bytes = new byte[(int) (size - start)];
            raf.seek(start);
            raf.readFully(bytes);
            String text = new String(bytes, StandardCharsets.UTF_8);

            List<String> lines = new ArrayList<>(Arrays.asList(text.split("\r?\n", -1)));
            if (!lines.isEmpty() && lines.get(lines.size() - 1).isEmpty()) {
                lines.remove(lines.size() - 1);
            }
            if (start > 0 && !lines.isEmpty()) {
                lines.remove(0); // first line is cut in the middle
            }
            boolean truncated = start > 0 || lines.size() > maxLines;
            if (lines.size() > maxLines) {
                lines = new ArrayList<>(lines.subList(lines.size() - maxLines, lines.size()));
            }
            body.put("available", true);
            body.put("sizeBytes", size);
            body.put("lastModified", Files.getLastModifiedTime(file).toMillis());
            body.put("truncated", truncated);
            body.put("lines", lines);
            return body;
        } catch (IOException e) {
            return unavailable(body, "Cannot read " + file + ": " + e.getMessage());
        }
    }

    static Map<String, Object> serverXml(String messagesLog) {
        Map<String, Object> body = new LinkedHashMap<>();
        if (messagesLog == null || messagesLog.isBlank()) {
            return unavailable(body, "messages.log path is not configured, so the server directory is unknown. Set it in Connection Settings.");
        }
        Path logs = Path.of(messagesLog).toAbsolutePath().normalize().getParent();
        Path serverDir = logs == null ? null : logs.getParent();
        Path file = serverDir == null ? null : serverDir.resolve("server.xml").normalize();
        if (file == null || !Files.isRegularFile(file) || !Files.isReadable(file)) {
            body.put("path", file == null ? "" : file.toString());
            return unavailable(body, "server.xml not found next to the logs folder (expected "
                    + (file == null ? "<serverDir>/server.xml" : file) + ").");
        }
        body.put("path", file.toString());
        try {
            body.put("available", true);
            body.put("lastModified", Files.getLastModifiedTime(file).toMillis());
            body.put("content", redactSecrets(Files.readString(file, StandardCharsets.UTF_8)));
            body.put("redacted", true);
            return body;
        } catch (IOException e) {
            return unavailable(body, "Cannot read " + file + ": " + e.getMessage());
        }
    }

    /** Masks literal passwords / secrets / tokens; ${env.X} style references are left readable. */
    static String redactSecrets(String xml) {
        String out = SECRET_ATTRIBUTE.matcher(xml).replaceAll(m -> java.util.regex.Matcher.quoteReplacement(
                m.group(1) + m.group(2) + REDACTED + m.group(2)));
        return SECRET_ELEMENT.matcher(out).replaceAll(m -> java.util.regex.Matcher.quoteReplacement(
                m.group(1) + REDACTED + m.group(3)));
    }

    private static Map<String, Object> unavailable(Map<String, Object> body, String reason) {
        body.put("available", false);
        body.put("reason", reason);
        return body;
    }
}
