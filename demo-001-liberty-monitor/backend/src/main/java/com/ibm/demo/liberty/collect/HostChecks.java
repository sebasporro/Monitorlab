package com.ibm.demo.liberty.collect;

import java.io.File;
import java.io.IOException;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Checks that need the Liberty host's filesystem: disk space and the startup time in messages.log. */
public class HostChecks {

    public record Disk(long totalBytes, long freeBytes) {
        public double usedPercent() {
            return totalBytes <= 0 ? Double.NaN : (totalBytes - freeBytes) * 100.0 / totalBytes;
        }
    }

    /** "The defaultServer server started in 7.967 seconds." (message CWWKF0011I) */
    private static final Pattern STARTED = Pattern.compile("CWWKF0011I.*? started in ([0-9]+(?:[.,][0-9]+)?) seconds");
    private static final int TAIL_BYTES = 4 * 1024 * 1024;

    /** Total and usable space of the volume holding {@code path}; null if it does not exist. */
    public Disk disk(String path) {
        File f = new File(path);
        if (!f.exists()) return null;
        long total = f.getTotalSpace();
        return total <= 0 ? null : new Disk(total, f.getUsableSpace());
    }

    /** Startup seconds from the last CWWKF0011I in the tail of messages.log; null if absent or unreadable. */
    public Double startupSeconds(String messagesLog) {
        File f = new File(messagesLog);
        if (!f.isFile()) return null;
        try (RandomAccessFile raf = new RandomAccessFile(f, "r")) {
            long len = raf.length();
            int n = (int) Math.min(len, TAIL_BYTES);
            byte[] buf = new byte[n];
            raf.seek(len - n);
            raf.readFully(buf);
            return parseStartupSeconds(new String(buf, StandardCharsets.UTF_8));
        } catch (IOException e) {
            return null;
        }
    }

    static Double parseStartupSeconds(String text) {
        Double last = null;
        Matcher m = STARTED.matcher(text);
        while (m.find()) {
            last = Double.parseDouble(m.group(1).replace(',', '.'));
        }
        return last;
    }

    public static String human(long bytes) {
        String[] u = {"B", "KB", "MB", "GB", "TB"};
        double v = bytes;
        int i = 0;
        while (v >= 1024 && i < u.length - 1) {
            v /= 1024;
            i++;
        }
        return String.format("%.1f %s", v, u[i]);
    }
}
