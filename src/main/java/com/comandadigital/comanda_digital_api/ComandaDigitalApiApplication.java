package com.comandadigital.comanda_digital_api;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.security.autoconfigure.UserDetailsServiceAutoConfiguration;

@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
public class ComandaDigitalApiApplication {

	public static void main(String[] args) {
		SpringApplication.run(ComandaDigitalApiApplication.class, args);
	}

}
