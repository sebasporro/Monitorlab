package com.ibm.demo.dbload;

import javax.servlet.ServletContextEvent;
import javax.servlet.ServletContextListener;
import javax.servlet.annotation.WebListener;

@WebListener
public class DbLoadLifecycle implements ServletContextListener {

    public static final String ATTRIBUTE = DbLoadEngine.class.getName();

    @Override
    public void contextInitialized(ServletContextEvent event) {
        DbLoadEngine engine = new DbLoadEngine();
        engine.start();
        event.getServletContext().setAttribute(ATTRIBUTE, engine);
    }

    @Override
    public void contextDestroyed(ServletContextEvent event) {
        DbLoadEngine engine = (DbLoadEngine) event.getServletContext().getAttribute(ATTRIBUTE);
        if (engine != null) {
            engine.shutdown();
        }
    }
}
