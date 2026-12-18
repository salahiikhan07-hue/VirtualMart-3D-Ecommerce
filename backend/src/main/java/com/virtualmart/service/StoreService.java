package com.virtualmart.service;

import com.virtualmart.dto.Api.*;
import com.virtualmart.repository.StoreRepository;
import java.util.List;
import java.math.BigDecimal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import static com.virtualmart.exception.Errors.*;

@Service
@Transactional(readOnly=true)
public class StoreService {
    private final StoreRepository store;
    public StoreService(StoreRepository store){this.store=store;}
    public List<Category> categories(){return store.categories();}
    public Category category(long id){return store.category(id);}
    public Details product(long id){return store.product(id);}
    public Page<Product> search(String q,Long category,BigDecimal min,BigDecimal max,boolean inStock,int page,int size,String sort){
        if(min!=null&&max!=null&&min.compareTo(max)>0)throw bad("minPrice exceeds maxPrice");
        String order=switch(sort){
            case "name" -> "p.name,p.id";
            case "price" -> "p.price,p.id";
            case "-price" -> "p.price DESC,p.id";
            case "id" -> "p.id";
            default -> throw bad("Use id, name, price or -price for sort");
        };
        return store.search(q,category,min,max,inStock,page,size,order);
    }
    public List<Aisle> aisles(){return store.aisles();}
    public List<Shelf> shelves(Long aisle){return store.shelves(aisle);}
    public List<Position> positions(Long shelf){return store.positions(shelf);}
    public Stock stock(long id){return store.stock(id);}

    @Transactional(isolation=Isolation.READ_COMMITTED)
    public Stock adjust(long id,Adjustment input){
        if(input.delta()==0)throw bad("Adjustment cannot be zero");
        store.lockProduct(id);
        if(store.stock(id).stockQuantity()+input.delta()<0)throw conflict("Insufficient stock");
        store.movement(id,null,"adjust:"+input.requestId(),"ADJUSTMENT",input.delta());
        return store.stock(id);
    }
}
