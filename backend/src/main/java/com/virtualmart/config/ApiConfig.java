package com.virtualmart.config;

import io.swagger.v3.oas.annotations.*;
import io.swagger.v3.oas.annotations.info.Info;
import io.swagger.v3.oas.annotations.security.SecurityScheme;
import io.swagger.v3.oas.annotations.enums.SecuritySchemeType;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.*;
import org.springframework.beans.factory.annotation.Value;

@Configuration
@OpenAPIDefinition(info=@Info(title="VirtualMart API",version="1.0",description="Amounts in INR. Shelf coordinates in metres."))
@SecurityScheme(name="bearer",type=SecuritySchemeType.HTTP,scheme="bearer",bearerFormat="JWT")
public class ApiConfig implements WebMvcConfigurer {
    @Value("${app.origins}") String[] origins;

    @Override public void addCorsMappings(CorsRegistry registry){
        registry.addMapping("/api/**").allowedOrigins(origins)
            .allowedMethods("GET","POST","PUT","DELETE","OPTIONS")
            .allowedHeaders("Authorization","Content-Type","Accept","X-Admin-Setup").maxAge(3600);
    }
}
