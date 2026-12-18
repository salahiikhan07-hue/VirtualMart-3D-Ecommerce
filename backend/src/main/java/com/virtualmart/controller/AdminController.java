package com.virtualmart.controller;

import com.virtualmart.dto.Admin.*;
import com.virtualmart.service.AdminService;
import jakarta.validation.Valid;
import java.util.Map;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;

@RestController
@RequestMapping("/api/admin")
public class AdminController {
    private final AdminService service;
    public AdminController(AdminService service){this.service=service;}

    @GetMapping("/dashboard")
    public Map<String,Object> dashboard(){return service.dashboard();}

    @PostMapping("/products") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void product(@Valid @RequestBody ProductInput input){service.product(input);}

    @PostMapping("/categories") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void category(@Valid @RequestBody CategoryInput input){service.category(input);}

    @PostMapping("/customers") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void customer(@Valid @RequestBody CustomerInput input){service.customer(input);}

    @PostMapping("/positions") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void position(@Valid @RequestBody Placement input){service.position(input);}

    @DeleteMapping("/positions/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@PathVariable long id){service.remove(id);}

    @PostMapping("/orders/{id}/collect") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void collect(@PathVariable long id){service.collect(id);}
}