package com.ibm.demo.liberty.model;

/**
 * One application deployed on a Liberty server.
 *
 * @param name          application name (as in server.xml / the ApplicationMBean)
 * @param state         lifecycle state reported by Liberty (STARTED, STARTING, STOPPED, INSTALLED...), or null if not reported
 * @param servlets      number of servlets of this application that have statistics (needs monitor-1.0)
 * @param requests      servlet requests served since the application started
 * @param avgResponseMs request-weighted average servlet response time in ms, null when there were no requests
 */
public record AppInfo(String name, String state, int servlets, long requests, Double avgResponseMs) {
}
