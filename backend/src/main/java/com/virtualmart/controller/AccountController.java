package com.virtualmart.controller;

import com.virtualmart.dto.Api.*;
import com.virtualmart.service.AccountService;
import java.util.List;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;

@RestController
@RequestMapping("/api")
@SecurityRequirement(name="bearer")
public class AccountController {
    private final AccountService service;
    public AccountController(AccountService service){this.service=service;}

    @GetMapping("/addresses")
    public List<Address> addresses(@AuthenticationPrincipal Jwt jwt){
        return service.addresses(Long.parseLong(jwt.getSubject()));
    }

    @GetMapping("/addresses/{id}")
    public Address address(@AuthenticationPrincipal Jwt jwt, @PathVariable @Positive long id){
        return service.address(Long.parseLong(jwt.getSubject()), id);
    }

    @PostMapping("/addresses") @ResponseStatus(HttpStatus.CREATED)
    public Address saveNew(@AuthenticationPrincipal Jwt jwt, @RequestBody @Valid AddressInput input){
        return service.save(Long.parseLong(jwt.getSubject()), null, input);
    }

    @PutMapping("/addresses/{id}")
    public Address save(@AuthenticationPrincipal Jwt jwt, @PathVariable @Positive long id, @RequestBody @Valid AddressInput input){
        return service.save(Long.parseLong(jwt.getSubject()), id, input);
    }

    @DeleteMapping("/addresses/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable @Positive long id){
        service.delete(Long.parseLong(jwt.getSubject()), id);
    }

    @GetMapping("/cart")
    public Cart cart(@AuthenticationPrincipal Jwt jwt){
        return service.cart(Long.parseLong(jwt.getSubject()));
    }

    @PutMapping("/cart")
    public Cart replace(@AuthenticationPrincipal Jwt jwt, @RequestBody @Valid CartUpdate request){
        return service.replace(Long.parseLong(jwt.getSubject()),request);
    }

    @PutMapping("/cart/items/{id}")
    public Cart set(@AuthenticationPrincipal Jwt jwt, @PathVariable @Positive long id, @RequestBody @Valid Quantity input){
        return service.set(Long.parseLong(jwt.getSubject()), id, input.quantity());
    }

    @DeleteMapping("/cart/items/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@AuthenticationPrincipal Jwt jwt, @PathVariable @Positive long id){
        service.remove(Long.parseLong(jwt.getSubject()), id);
    }

    @DeleteMapping("/cart") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeAll(@AuthenticationPrincipal Jwt jwt){
        service.remove(Long.parseLong(jwt.getSubject()), null);
    }

    @GetMapping("/orders")
    public List<Order> orders(@AuthenticationPrincipal Jwt jwt){
        return service.orders(Long.parseLong(jwt.getSubject()));
    }

    @GetMapping("/orders/{id}")
    public OrderDetails order(@AuthenticationPrincipal Jwt jwt, @PathVariable @Positive long id){
        return service.order(Long.parseLong(jwt.getSubject()), id);
    }

    @PutMapping("/admin/orders/{id}/status")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void advance(@PathVariable @Positive long id,@RequestBody @Valid Fulfillment input){
        service.advance(id,input.status());
    }

    @PostMapping("/orders") @ResponseStatus(HttpStatus.CREATED)
    public OrderDetails checkout(@AuthenticationPrincipal Jwt jwt, @RequestBody @Valid Checkout input){
        return service.checkout(Long.parseLong(jwt.getSubject()), input);
    }

    @PostMapping("/orders/{id}/cancel")
    public OrderDetails cancel(@AuthenticationPrincipal Jwt jwt, @PathVariable @Positive long id){
        return service.cancel(Long.parseLong(jwt.getSubject()), id);
    }
}
