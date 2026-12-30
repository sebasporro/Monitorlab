package com.ibm.demo.liberty;

import com.ibm.demo.liberty.config.LibertyConfig;
import com.ibm.demo.liberty.config.MutableLibertyConfig;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.inject.Produces;
import jakarta.enterprise.inject.Typed;

/** Creates the configuration holder of the server configured at startup (liberty.*). */
public class Beans {

    @Produces
    @ApplicationScoped
    @Typed(MutableLibertyConfig.class)
    MutableLibertyConfig mutableLibertyConfig(LibertyConfig bootstrap) {
        return new MutableLibertyConfig(bootstrap);
    }
}
