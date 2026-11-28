package com.comandadigital.comanda_digital_api;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;

@SpringBootTest
@ActiveProfiles("test")
@TestPropertySource("classpath:/isolated-test.properties")
class ComandaDigitalApiApplicationTests {

	@Test
	void contextLoads() {
	}

}
