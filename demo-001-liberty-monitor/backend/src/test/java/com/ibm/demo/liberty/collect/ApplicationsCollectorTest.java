package com.ibm.demo.liberty.collect;

import com.ibm.demo.liberty.model.AppInfo;
import com.ibm.demo.liberty.model.ApplicationsReport;
import org.junit.jupiter.api.Test;

import java.io.IOException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ApplicationsCollectorTest {

    private static final String APP = "WebSphere:service=com.ibm.websphere.application.ApplicationMBean,name=";
    private static final String SERVLET = "WebSphere:type=ServletStats,name=";

    @Test
    void listsAppsWithStateAndWeightedServletFigures() {
        FakeApi api = new FakeApi()
                .mbean(APP + "shop", "State", "STARTED")
                .mbean(APP + "admin", "State", "STOPPED")
                .mbean(SERVLET + "shop.A", "AppName", "shop", "RequestCount", "100", "ResponseTime", "2000000.0")
                .mbean(SERVLET + "shop.B", "AppName", "shop", "RequestCount", "300", "ResponseTime", "6000000.0");

        ApplicationsReport r = new ApplicationsCollector(api).collect();

        assertTrue(r.available());
        assertEquals(2, r.apps().size());
        AppInfo admin = r.apps().get(0); // sorted by name
        assertEquals("admin", admin.name());
        assertEquals("STOPPED", admin.state());
        assertEquals(0, admin.requests());
        assertNull(admin.avgResponseMs());
        AppInfo shop = r.apps().get(1);
        assertEquals("STARTED", shop.state());
        assertEquals(2, shop.servlets());
        assertEquals(400, shop.requests());
        assertEquals(5.0, shop.avgResponseMs(), 0.0001); // (100*2ms + 300*6ms) / 400
    }

    @Test
    void appsAreStillListedWithoutServletStats() {
        FakeApi api = new FakeApi().mbean(APP + "shop", "State", "STARTED");

        ApplicationsReport r = new ApplicationsCollector(api).collect();

        assertTrue(r.available());
        assertEquals(1, r.apps().size());
        assertEquals(0, r.apps().get(0).servlets());
        assertNull(r.apps().get(0).avgResponseMs());
    }

    @Test
    void unreachableServerIsReportedWithAReason() {
        FakeApi api = new FakeApi();
        api.failAll = new IOException("boom");

        ApplicationsReport r = new ApplicationsCollector(api).collect();

        assertFalse(r.available());
        assertEquals("boom", r.reason());
        assertTrue(r.apps().isEmpty());
    }
}
