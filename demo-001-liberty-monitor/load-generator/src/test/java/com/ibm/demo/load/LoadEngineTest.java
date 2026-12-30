package com.ibm.demo.load;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class LoadEngineTest {

    @Test
    void memoryGrowsAndShrinks() {
        LoadEngine e = new LoadEngine();
        assertEquals(8, e.setMemoryMb(8));
        assertEquals(8, e.memoryMb());
        assertEquals(2, e.setMemoryMb(2));
        assertEquals(0, e.setMemoryMb(0));
    }

    @Test
    void maxMemoryIsBelowHeapMax() {
        LoadEngine e = new LoadEngine();
        assertTrue(e.maxMemoryMb() > 0);
        assertTrue((long) e.maxMemoryMb() * LoadEngine.CHUNK_BYTES < Runtime.getRuntime().maxMemory());
    }

    @Test
    void cpuWorkersStartAndStop() throws Exception {
        LoadEngine e = new LoadEngine();
        e.start();
        e.setCpuPercent(50);
        assertEquals(50, e.cpuPercent());
        Thread.sleep(150);
        e.stop();
        assertEquals(0, e.cpuPercent());
    }

    @Test
    void parseValidatesRange() {
        assertNull(LoadServlet.parse(null, "cpu", 0, 100));
        assertEquals(40, LoadServlet.parse("40", "cpu", 0, 100));
        assertThrows(IllegalArgumentException.class, () -> LoadServlet.parse("101", "cpu", 0, 100));
        assertThrows(IllegalArgumentException.class, () -> LoadServlet.parse("-1", "cpu", 0, 100));
        assertThrows(IllegalArgumentException.class, () -> LoadServlet.parse("abc", "cpu", 0, 100));
    }
}
