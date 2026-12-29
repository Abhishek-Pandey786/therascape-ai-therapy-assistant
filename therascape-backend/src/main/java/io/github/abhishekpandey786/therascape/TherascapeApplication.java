package io.github.abhishekpandey786.therascape;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class TherascapeApplication {

    public static void main(String[] args) {
        SpringApplication.run(TherascapeApplication.class, args);
    }
}
