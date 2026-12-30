package com.ibm.demo.load;

import javax.servlet.ServletContextEvent;
import javax.servlet.ServletContextListener;
import javax.servlet.annotation.WebListener;

/** Owns the single {@link LoadEngine}; stops all load when the application is undeployed. */
@WebListener
public class LoadLifecycle implements ServletContextListener {

    static final String ATTRIBUTE = LoadEngine.class.getName();

    @Override
    public void contextInitialized(ServletContextEvent event) {
        LoadEngine engine = new LoadEngine();
        engine.start();
        event.getServletContext().setAttribute(ATTRIBUTE, engine);
    }

    @Override
    public void contextDestroyed(ServletContextEvent event) {
        LoadEngine engine = (LoadEngine) event.getServletContext().getAttribute(ATTRIBUTE);
        if (engine != null) {
            engine.stop();
        }
    }
}
