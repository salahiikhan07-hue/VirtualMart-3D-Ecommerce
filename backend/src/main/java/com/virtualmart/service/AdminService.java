package com.virtualmart.service;

import com.virtualmart.dto.Admin.*;
import com.virtualmart.repository.StoreRepository;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import static com.virtualmart.exception.Errors.*;

@Service
@Transactional
public class AdminService {
    private final StoreRepository store;
    private final JdbcTemplate db;
    public AdminService(StoreRepository store,JdbcTemplate db){this.store=store;this.db=db;}

    private static final String CUSTOMER="""
        EXISTS(SELECT 1 FROM user_roles ur JOIN roles r ON r.id=ur.role_id
        WHERE ur.user_id=u.id AND r.code='CUSTOMER')
        AND NOT EXISTS(SELECT 1 FROM user_roles ur JOIN roles r ON r.id=ur.role_id
        WHERE ur.user_id=u.id AND r.code='ADMIN')
        """;

    @Transactional(readOnly=true)
    public Map<String,Object> dashboard(){
        var result=new LinkedHashMap<String,Object>();
        result.put("drivers",db.queryForList("""
            SELECT u.id,u.full_name AS name,u.email FROM users u JOIN user_roles ur ON ur.user_id=u.id
            JOIN roles r ON r.id=ur.role_id WHERE r.code='DRIVER' AND u.enabled=1 ORDER BY u.full_name
            """));
        result.put("products",db.queryForList("""
            SELECT p.id,p.sku,p.name,p.description,p.pack_size AS packSize,p.category_id AS categoryId,
            p.price,p.mrp,p.active,s.stock_quantity AS stock,i.uri AS imageUri
            FROM products p JOIN product_stock s ON s.product_id=p.id
            LEFT JOIN product_images i ON i.product_id=p.id AND i.sort_order=0 ORDER BY p.id DESC
            """));
        result.put("categories",store.categories());
        result.put("customers",db.queryForList("""
            SELECT u.id,u.full_name AS name,u.email,u.enabled,
            (SELECT COUNT(*) FROM orders o WHERE o.user_id=u.id) AS orderCount
            FROM users u WHERE
            """+CUSTOMER+" ORDER BY u.id DESC"));
        result.put("orders",db.queryForList("""
            SELECT o.id,o.order_number AS number,o.status,o.total_amount AS amount,o.recipient,
            o.delivery_phone AS phone,o.delivery_address AS address,o.created_at AS created,d.driver_id AS driverId
            FROM orders o LEFT JOIN deliveries d ON d.order_id=o.id ORDER BY o.id DESC
            """));
        result.put("lines",db.queryForList("""
            SELECT i.order_id AS orderId,i.product_id AS productId,i.product_name AS name,
            i.quantity,i.pack_size AS packSize,i.unit_price AS price
            FROM order_items i ORDER BY i.id DESC
            """));
        result.put("payments",db.queryForList("""
            SELECT p.id,p.order_id AS orderId,o.order_number AS number,p.method,p.status,p.amount,
            p.created_at AS created,p.paid_at AS paid,p.provider_reference AS reference
            FROM payments p JOIN orders o ON o.id=p.order_id ORDER BY p.updated_at DESC,p.id DESC
            """));
        result.put("revenue",db.queryForObject("""
            SELECT COALESCE(SUM(p.amount),0) FROM payments p JOIN orders o ON o.id=p.order_id
            WHERE p.status='SUCCESS' AND p.method<>'DEMO_ONLINE' AND o.status NOT IN ('CANCELLED','REFUNDED')
            """,java.math.BigDecimal.class));
        result.put("aisles",store.aisles());
        result.put("shelves",store.shelves(null));
        result.put("positions",store.positions(null));
        return result;
    }

    public void customer(CustomerInput c){
        if(db.update("UPDATE users u SET enabled=? WHERE u.id=? AND "+CUSTOMER,c.enabled(),c.id())!=1)
            throw missing("Customer");
    }
    public void category(CategoryInput c){
        if(c.id()==null)db.update("INSERT INTO categories(name,slug,description) VALUES(?,?,?)",c.name(),c.slug(),c.description());
        else if(db.update("UPDATE categories SET name=?,slug=?,description=? WHERE id=?",c.name(),c.slug(),c.description(),c.id())!=1)
            throw missing("Category");
    }
    public void product(ProductInput p){
        if(p.price().compareTo(p.mrp())>0)throw conflict("Selling price exceeds list price");
        store.category(p.categoryId());
        Long id=p.id();
        if(id==null){
            db.update("""
                INSERT INTO products(category_id,sku,name,description,pack_size,price,mrp,active)
                VALUES(?,?,?,?,?,?,?,?)
                """,p.categoryId(),p.sku(),p.name(),p.description(),p.packSize(),p.price(),p.mrp(),p.active());
            id=db.queryForObject("SELECT LAST_INSERT_ID()",Long.class);
        }else{
            store.lockProduct(id);
            db.update("""
                UPDATE products SET category_id=?,sku=?,name=?,description=?,pack_size=?,price=?,mrp=?,active=? WHERE id=?
                """,p.categoryId(),p.sku(),p.name(),p.description(),p.packSize(),p.price(),p.mrp(),p.active(),id);
            if(!p.active()){
                db.update("""
                    UPDATE carts c JOIN cart_items i ON i.cart_id=c.id SET c.version=c.version+1
                    WHERE c.status='ACTIVE' AND i.product_id=?
                    """,id);
                db.update("""
                    DELETE i FROM cart_items i JOIN carts c ON c.id=i.cart_id
                    WHERE c.status='ACTIVE' AND i.product_id=?
                    """,id);
            }
        }
        if(p.imageUri()==null||p.imageUri().isBlank())
            db.update("DELETE FROM product_images WHERE product_id=? AND sort_order=0",id);
        else db.update("""
            INSERT INTO product_images(product_id,uri,alt_text,sort_order) VALUES(?,?,?,0)
            ON DUPLICATE KEY UPDATE uri=?,alt_text=?
            """,id,p.imageUri(),p.name(),p.imageUri(),p.name());
    }

    public void position(Placement p){
        if(!store.lockProduct(p.productId()))throw conflict("Activate the product before placing it");
        var shelf=store.shelves(null).stream().filter(s->s.id()==p.shelfId()).findFirst().orElseThrow(()->missing("Shelf"));
        if(Math.abs(p.localX().doubleValue())>shelf.widthM().doubleValue()/2 ||
           Math.abs(p.localZ().doubleValue())>shelf.depthM().doubleValue()/2)
            throw conflict("Position outside shelf bounds");
        if(p.id()==null)db.update("""
            INSERT INTO product_shelf_positions(product_id,shelf_id,slot_number,local_x,local_y,local_z,yaw_degrees,facings)
            VALUES(?,?,?,?,?,?,?,?)
            """,p.productId(),p.shelfId(),p.slotNumber(),p.localX(),p.localY(),p.localZ(),p.yawDegrees(),p.facings());
        else if(db.update("""
            UPDATE product_shelf_positions SET product_id=?,shelf_id=?,slot_number=?,local_x=?,local_y=?,local_z=?,yaw_degrees=?,facings=? WHERE id=?
            """,p.productId(),p.shelfId(),p.slotNumber(),p.localX(),p.localY(),p.localZ(),p.yawDegrees(),p.facings(),p.id())!=1)
            throw missing("Placement");
    }
    public void remove(long id){
        if(db.update("DELETE FROM product_shelf_positions WHERE id=?",id)!=1)throw missing("Placement");
    }
    public void collect(long id){
        if(db.update("""
            UPDATE payments p JOIN orders o ON p.order_id=o.id
            SET p.status='SUCCESS',p.paid_at=UTC_TIMESTAMP(6)
            WHERE o.id=? AND o.status='DELIVERED' AND p.method='COD' AND p.status='PENDING'
            """,id)!=1)throw conflict("Only delivered orders with outstanding cash can be settled");
    }
}