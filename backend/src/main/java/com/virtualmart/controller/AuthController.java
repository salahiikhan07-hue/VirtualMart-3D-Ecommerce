package com.virtualmart.controller;

import com.virtualmart.dto.Api.*;
import com.virtualmart.service.AuthService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService auth;
    public AuthController(AuthService auth){this.auth=auth;}

    @PostMapping("/register") @ResponseStatus(HttpStatus.CREATED)
    public Token register(@RequestBody @Valid Registration request){return auth.register(request);}

    @PostMapping("/admin-setup") @ResponseStatus(HttpStatus.CREATED)
    public java.util.Map<String,Boolean> createAdmin(@RequestBody @Valid Registration request,
        @RequestHeader(value="X-Admin-Setup",required=false) String key,
        org.springframework.security.core.Authentication auth){
        boolean admin=auth!=null && auth.getAuthorities().stream().anyMatch(a->a.getAuthority().equals("ROLE_ADMIN"));
        this.auth.createAdmin(request,key,admin);
        return java.util.Map.of("created",true);
    }

    @PostMapping("/login")
    public Token login(@RequestBody @Valid Login request){return auth.login(request);}
    @GetMapping("/me")
    @SecurityRequirement(name="bearer")
    public Profile me(@AuthenticationPrincipal Jwt jwt){
        return auth.profile(Long.parseLong(jwt.getSubject()),null);
    }

    @PutMapping("/me")
    @SecurityRequirement(name="bearer")
    public Profile update(@AuthenticationPrincipal Jwt jwt,@Valid @RequestBody ProfileUpdate change){
        return auth.profile(Long.parseLong(jwt.getSubject()),change);
    }
}
