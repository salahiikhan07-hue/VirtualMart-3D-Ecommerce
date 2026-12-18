package com.virtualmart.repository;

import com.virtualmart.dto.Api.*;
import java.util.*;
import java.math.BigDecimal;
import org.springframework.jdbc.core.*;
import org.springframework.stereotype.Repository;
import static com.virtualmart.exception.Errors.*;

@Repository
public class StoreRepository {
    private final JdbcTemplate db;
    public StoreRepository(JdbcTemplate db){this.db=db;}
    protected <T> List<T> list(Class<T> type,String sql,Object...args){
        return db.query(sql,DataClassRowMapper.newInstance(type),args);
    }
    protected <T> T one(Class<T> type,String sql,Object...args){
        return list(type,sql,args).stream().findFirst().orElseThrow(()->missing(type.getSimpleName()));
    }
    private static final String PRODUCTS="""
        SELECT p.id,p.category_id,p.sku,p.name,p.description,p.pack_size,p.price,p.mrp,s.stock_quantity,
        (SELECT uri FROM product_images WHERE product_id=p.id AND sort_order=0) image_uri
        FROM products p JOIN product_stock s ON s.product_id=p.id WHERE p.active=1
        """;
    public List<Category> categories(){return list(Category.class,"SELECT * FROM categories ORDER BY name");}
    public Category category(long id){return one(Category.class,"SELECT * FROM categories WHERE id=?",id);}
    public Details product(long id){
        return new Details(one(Product.class,PRODUCTS+" AND p.id=?",id),
            list(Image.class,"SELECT * FROM product_images WHERE product_id=? ORDER BY sort_order",id),
            list(Asset.class,"SELECT * FROM product_3d_assets WHERE product_id=? ORDER BY lod",id));
    }
    public Page<Product> search(String q,Long category,BigDecimal min,BigDecimal max,boolean inStock,
                                int page,int size,String ordering){
        String query=PRODUCTS;
        List<Object> args=new ArrayList<>();
        if(q!=null&&!q.isBlank()){
            query+=" AND LOCATE(?,CONCAT_WS(' ',p.name,p.sku,p.description))>0";
            args.add(q.strip());
        }
        if(category!=null){query+=" AND p.category_id=?";args.add(category);}
        if(min!=null){query+=" AND p.price>=?";args.add(min);}
        if(max!=null){query+=" AND p.price<=?";args.add(max);}
        if(inStock)query+=" AND s.stock_quantity>0";
        long count=db.queryForObject("SELECT COUNT(*) FROM ("+query+") matches_found",Long.class,args.toArray());
        args.add(size);
        args.add((long)page*size);
        var result=list(Product.class,query+" ORDER BY "+ordering+" LIMIT ? OFFSET ?",args.toArray());
        return new Page<>(result,page,size,count,(count+size-1)/size);
    }
    public List<Aisle> aisles(){return list(Aisle.class,"SELECT * FROM store_aisles ORDER BY id");}
    public List<Shelf> shelves(Long aisle){
        return aisle==null?list(Shelf.class,"SELECT * FROM store_shelves ORDER BY id"):
            list(Shelf.class,"SELECT * FROM store_shelves WHERE aisle_id=? ORDER BY id",aisle);
    }
    public List<Position> positions(Long shelf){
        return shelf==null?list(Position.class,"SELECT * FROM product_shelf_positions ORDER BY shelf_id,slot_number"):
            list(Position.class,"SELECT * FROM product_shelf_positions WHERE shelf_id=? ORDER BY slot_number",shelf);
    }
    public Stock stock(long id){return one(Stock.class,"SELECT * FROM product_stock WHERE product_id=?",id);}
    public boolean lockProduct(long id){
        return db.query("SELECT active FROM products WHERE id=? FOR UPDATE",(r,n)->r.getBoolean(1),id)
            .stream().findFirst().orElseThrow(()->missing("Product"));
    }
    public void movement(long productId,Long lineId,String key,String reason,int delta){
        db.update("INSERT INTO inventory_transactions(product_id,order_item_id,event_key,reason,quantity_delta) VALUES(?,?,?,?,?)",
            productId,lineId,key,reason,delta);
    }
}
