package com.virtualmart.controller;

import com.virtualmart.dto.Api.*;
import com.virtualmart.service.StoreService;
import java.util.List;
import java.math.BigDecimal;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.web.bind.annotation.*;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.Operation;

@RestController
@RequestMapping("/api")
public class StoreController {
    private final StoreService service;
    public StoreController(StoreService service){this.service=service;}

    @GetMapping("/categories")
    public List<Category> categories(){return service.categories();}
    @GetMapping("/categories/{id}")
    public Category category(@PathVariable @Positive long id){return service.category(id);}
    @GetMapping("/products/{id}")
    public Details product(@PathVariable @Positive long id){return service.product(id);}

    @Operation(summary="Search by name, description or SKU. Sort by id, name, price or -price.")
    @GetMapping("/products")
    public Page<Product> products(@RequestParam(required=false) @Size(max=120) String q,
        @RequestParam(required=false) @Positive Long categoryId,
        @RequestParam(required=false) @PositiveOrZero @Digits(integer=10,fraction=2) BigDecimal minPrice,
        @RequestParam(required=false) @PositiveOrZero @Digits(integer=10,fraction=2) BigDecimal maxPrice,
        @RequestParam(defaultValue="false") boolean inStock,
        @RequestParam(defaultValue="0") @Min(0) int page,
        @RequestParam(defaultValue="20") @Min(1) @Max(100) int size,
        @RequestParam(defaultValue="id") String sort){
        return service.search(q,categoryId,minPrice,maxPrice,inStock,page,size,sort);
    }

    @GetMapping("/store/aisles")
    public List<Aisle> aisles(){return service.aisles();}
    @GetMapping("/store/shelves")
    public List<Shelf> shelves(@RequestParam(required=false) @Positive Long aisleId){return service.shelves(aisleId);}
    @GetMapping("/store/positions")
    public List<Position> positions(@RequestParam(required=false) @Positive Long shelfId){return service.positions(shelfId);}
    @GetMapping("/inventory/{id}")
    public Stock inventory(@PathVariable @Positive long id){return service.stock(id);}
    @SecurityRequirement(name="bearer")
    @Operation(summary="Admin only. Post a signed stock change with a unique request ID.")
    @PostMapping("/inventory/{id}/adjustments")
    public Stock adjust(@PathVariable @Positive long id,@RequestBody @Valid Adjustment request){
        return service.adjust(id,request);
    }
}
