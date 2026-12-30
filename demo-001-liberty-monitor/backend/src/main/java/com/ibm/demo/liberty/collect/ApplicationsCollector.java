package com.ibm.demo.liberty.collect;

import com.fasterxml.jackson.databind.JsonNode;
import com.ibm.demo.liberty.client.LibertyApi;
import com.ibm.demo.liberty.model.AppInfo;
import com.ibm.demo.liberty.model.ApplicationsReport;

import java.io.IOException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Lists the applications deployed on one Liberty server: name and state come from the
 * {@code ApplicationMBean}s, request figures from the {@code ServletStats} MBeans (monitor-1.0).
 * Read-only; the servlet statistics are optional and simply left empty when monitor-1.0 is not enabled.
 */
public class ApplicationsCollector {

    static final String APP_MBEANS = "WebSphere:service=com.ibm.websphere.application.ApplicationMBean,*";
    static final String SERVLET_MBEANS = "WebSphere:type=ServletStats,*";

    private final LibertyApi api;

    public ApplicationsCollector(LibertyApi api) {
        this.api = api;
    }

    public ApplicationsReport collect() {
        List<String> appBeans;
        try {
            appBeans = api.queryNames(APP_MBEANS);
        } catch (IOException | RuntimeException e) {
            return ApplicationsReport.unavailable(e.getMessage());
        }

        Map<String, ServletTotals> servlets = servletTotals();
        List<AppInfo> apps = new ArrayList<>();
        for (String bean : appBeans) {
            String name = HealthCollector.poolName(bean);
            String state = null;
            try {
                state = HealthCollector.text(api.attributes(bean, "State"), "State");
            } catch (IOException | RuntimeException e) {
                // state stays unknown; the application is still listed
            }
            ServletTotals t = servlets.getOrDefault(name, ServletTotals.EMPTY);
            apps.add(new AppInfo(name, state, t.servlets, t.requests, t.requests > 0 ? t.responseNs / t.requests / 1_000_000 : null));
        }
        apps.sort(Comparator.comparing(AppInfo::name, String.CASE_INSENSITIVE_ORDER));
        return new ApplicationsReport(true, null, System.currentTimeMillis(), apps);
    }

    /** Servlet count, requests and total response time per application name. Empty when unavailable. */
    private Map<String, ServletTotals> servletTotals() {
        Map<String, ServletTotals> out = new HashMap<>();
        try {
            for (String bean : api.queryNames(SERVLET_MBEANS)) {
                Map<String, JsonNode> s = api.attributes(bean, "AppName", "RequestCount", "ResponseTime");
                String app = HealthCollector.text(s, "AppName");
                if (app == null) continue;
                double count = HealthCollector.num(s, "RequestCount");
                double mean = HealthCollector.num(s, "ResponseTime"); // mean per request, in ns
                ServletTotals t = out.computeIfAbsent(app, k -> new ServletTotals());
                t.servlets++;
                if (count > 0) {
                    t.requests += (long) count;
                    if (!Double.isNaN(mean)) t.responseNs += mean * count;
                }
            }
        } catch (IOException | RuntimeException e) {
            // optional: apps are listed without request figures
        }
        return out;
    }

    private static final class ServletTotals {
        static final ServletTotals EMPTY = new ServletTotals();
        int servlets;
        long requests;
        double responseNs;
    }
}
