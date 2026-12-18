package com.virtualmart.controller;

import com.virtualmart.dto.Api.Registration;
import com.virtualmart.service.Dispatch;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.http.*;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;

@RestController
@RequestMapping("/api")
@SecurityRequirement(name="bearer")
public class DispatchController {
    private final Dispatch dispatch;
    public DispatchController(Dispatch dispatch){this.dispatch=dispatch;}
    public record Assign(@Positive long driverId){}
    public record Point(@NotNull @DecimalMin("-90") @DecimalMax("90") Double latitude,
                        @NotNull @DecimalMin("-180") @DecimalMax("180") Double longitude){}
    public record Proof(@NotNull @Pattern(regexp="[0-9]{6}") String code){}
    private long uid(Jwt jwt){return Long.parseLong(jwt.getSubject());}

    @PostMapping("/admin/drivers") @ResponseStatus(HttpStatus.CREATED)
    public Map<String,Long> create(@Valid @RequestBody Registration input){
        return Map.of("id",dispatch.create(input));
    }
    @PutMapping("/admin/orders/{id}/driver") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void assign(@PathVariable long id,@Valid @RequestBody Assign input){dispatch.assign(id,input.driverId());}
    @GetMapping("/driver/jobs")
    public List<Map<String,Object>> jobs(@AuthenticationPrincipal Jwt jwt){return dispatch.jobs(uid(jwt));}
    @PutMapping("/driver/jobs/{id}/location") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void share(@AuthenticationPrincipal Jwt jwt,@PathVariable long id,@RequestBody @Valid Point p){
        dispatch.location(uid(jwt),id,p.latitude(),p.longitude());
    }
    @DeleteMapping("/driver/jobs/{id}/location") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void clear(@AuthenticationPrincipal Jwt jwt,@PathVariable long id){
        dispatch.location(uid(jwt),id,null,null);
    }
    @PostMapping("/driver/jobs/{id}/complete") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void complete(@AuthenticationPrincipal Jwt jwt,@PathVariable long id,@Valid @RequestBody Proof proof){
        if(!dispatch.complete(uid(jwt),id,proof.code()))
            throw com.virtualmart.exception.Errors.conflict("Incorrect or expired code. Ask the customer to check their order.");
    }
    @GetMapping("/orders/{id}/delivery")
    public Map<String,Object> tracking(@AuthenticationPrincipal Jwt jwt,@PathVariable long id){return dispatch.track(uid(jwt),id);}
    @PostMapping("/orders/{id}/code")
    public Map<String,String> code(@AuthenticationPrincipal Jwt jwt,@PathVariable long id){return Map.of("code",dispatch.issue(uid(jwt),id));}
    @GetMapping("/notifications")
    public List<Map<String,Object>> events(@AuthenticationPrincipal Jwt jwt){return dispatch.events(uid(jwt));}
}