package com.virtualmart.security;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import java.nio.charset.StandardCharsets;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.http.*;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.oauth2.server.resource.authentication.*;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;
import static org.springframework.security.config.Customizer.withDefaults;

@Configuration
public class SecurityConfig {
    @Bean BCryptPasswordEncoder encoder(){return new BCryptPasswordEncoder(12);}
    @Bean SecretKey key(@Value("${app.jwt.secret}") String secret){
        byte[] bytes=secret.getBytes(StandardCharsets.UTF_8);
        if(bytes.length<32)throw new IllegalStateException("Set JWT_SECRET to at least 32 random bytes");
        return new SecretKeySpec(bytes,"HmacSHA256");
    }
    @Bean JwtEncoder jwtEncoder(SecretKey key){
        return new NimbusJwtEncoder(new ImmutableSecret<>(key));
    }
    @Bean JwtDecoder decoder(SecretKey key){
        var decoder=NimbusJwtDecoder.withSecretKey(key).build();
        decoder.setJwtValidator(JwtValidators.createDefaultWithIssuer("virtualmart"));
        return decoder;
    }
    @Bean SecurityFilterChain chain(HttpSecurity http,com.virtualmart.repository.Customers users)throws Exception {
        AuthenticationEntryPoint unauthorized=(req,res,e)->{
            res.setHeader("WWW-Authenticate","Bearer");
            problem(res,401,"Authentication required");
        };
        AccessDeniedHandler forbidden=(req,res,e)->problem(res,403,"Access denied");
        return http.cors(withDefaults()).csrf(c->c.disable())
            .sessionManagement(s->s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(r->r
                .requestMatchers("/swagger-ui/**","/swagger-ui.html","/v3/api-docs/**","/error").permitAll()
                .requestMatchers(HttpMethod.POST,"/api/auth/register","/api/auth/login","/api/auth/admin-setup").permitAll()
                .requestMatchers(HttpMethod.GET,"/api/products/**","/api/categories/**","/api/store/**","/api/inventory/**").permitAll()
                .requestMatchers("/api/inventory/**","/api/admin/**").hasRole("ADMIN")
                .requestMatchers("/api/driver/**").hasRole("DRIVER")
                .anyRequest().authenticated())
            .exceptionHandling(c->c.authenticationEntryPoint(unauthorized).accessDeniedHandler(forbidden))
            .oauth2ResourceServer(s->s.authenticationEntryPoint(unauthorized).accessDeniedHandler(forbidden)
                .jwt(j->j.jwtAuthenticationConverter(jwt->{
                    long id=Long.parseLong(jwt.getSubject());
                    users.findById(id).filter(c->c.enabled())
                        .orElseThrow(()->new org.springframework.security.oauth2.server.resource.InvalidBearerTokenException("Inactive account"));
                    var granted=users.roles(id).stream().map(role->
                        new org.springframework.security.core.authority.SimpleGrantedAuthority("ROLE_"+role)).toList();
                    return new JwtAuthenticationToken(jwt,granted);
                }))).build();
    }
    private static void problem(jakarta.servlet.http.HttpServletResponse res,int status,String title)throws java.io.IOException{
        res.setStatus(status);
        res.setContentType("application/problem+json");
        res.getWriter().write("{\"status\":"+status+",\"title\":\""+title+"\"}");
    }
}
