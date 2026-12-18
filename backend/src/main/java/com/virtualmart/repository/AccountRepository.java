package com.virtualmart.repository;

import com.virtualmart.dto.Api.*;
import com.virtualmart.entity.ActiveCart;
import java.util.*;
import java.math.BigDecimal;
import org.springframework.jdbc.core.*;
import org.springframework.stereotype.Repository;
import static com.virtualmart.exception.Errors.*;

@Repository
public class AccountRepository {
    private final JdbcTemplate db;
    public AccountRepository(JdbcTemplate db){this.db=db;}
    private <T> List<T> list(Class<T> type,String sql,Object... args){
        return db.query(sql,DataClassRowMapper.newInstance(type),args);
    }
    // LAST_INSERT_ID is connection-local. Every caller runs in a Spring transaction.
    private long insert(String sql,Object...args){
        db.update(sql,args);
        return db.queryForObject("SELECT LAST_INSERT_ID()",Long.class);
    }
    public List<Address> addresses(long user){
        return list(Address.class,"SELECT * FROM user_addresses WHERE user_id=? ORDER BY id",user);
    }
    public Address address(long user,long id){
        return list(Address.class,"SELECT * FROM user_addresses WHERE user_id=? AND id=?",user,id)
            .stream().findFirst().orElseThrow(()->missing("Address"));
    }
    public long saveAddress(long user,Long id,AddressInput a){
        if(id==null)return insert("""
            INSERT INTO user_addresses(user_id,label,recipient,phone,line1,line2,city,state_name,pin_code)
            VALUES(?,?,?,?,?,?,?,?,?)
            """,user,a.label(),a.recipient(),a.phone(),a.line1(),a.line2(),a.city(),a.stateName(),a.pinCode());
        db.update("""
            UPDATE user_addresses SET label=?,recipient=?,phone=?,line1=?,line2=?,city=?,state_name=?,pin_code=?
            WHERE user_id=? AND id=?
            """,a.label(),a.recipient(),a.phone(),a.line1(),a.line2(),a.city(),a.stateName(),a.pinCode(),user,id);
        return id;
    }
    public void deleteAddress(long user,long id){
        if(db.update("DELETE FROM user_addresses WHERE user_id=? AND id=?",user,id)==0)throw missing("Address");
    }
    public Optional<ActiveCart> active(long user){
        return list(ActiveCart.class,"SELECT id,version FROM carts WHERE user_id=? AND status='ACTIVE'",user).stream().findFirst();
    }
    public ActiveCart createCart(long user){
        return new ActiveCart(insert("INSERT INTO carts(user_id) VALUES(?)",user),0);
    }
    public List<Line> lines(long cart){
        return list(Line.class,"""
            SELECT i.product_id,p.name product_name,p.pack_size,i.quantity,p.price unit_price,p.mrp
            FROM cart_items i JOIN products p ON p.id=i.product_id WHERE cart_id=? ORDER BY i.product_id
            """,cart);
    }
    public void setItem(long cart,long id,int quantity){
        db.update("""
            INSERT INTO cart_items(cart_id,product_id,quantity) VALUES(?,?,?)
            ON DUPLICATE KEY UPDATE quantity=?
            """,cart,id,quantity,quantity);
        bump(cart);
    }
    public void remove(long cart,Long id){
        if(id==null)db.update("DELETE FROM cart_items WHERE cart_id=?",cart);
        else if(db.update("DELETE FROM cart_items WHERE cart_id=? AND product_id=?",cart,id)==0)throw missing("Cart item");
        bump(cart);
    }
    private void bump(long cart){db.update("UPDATE carts SET version=version+1 WHERE id=?",cart);}
    public long place(long user,Address a,Cart c,String reference){
        long order=insert("""
            INSERT INTO orders(order_number,user_id,cart_id,recipient,delivery_phone,delivery_address,subtotal,discount,delivery_fee)
            VALUES(?,?,?,?,?,?,?,?,?)
            ""","VM-"+UUID.randomUUID(),user,c.id(),a.recipient(),a.phone(),a.formatted(),c.subtotal(),c.discount(),c.deliveryFee());
        db.update("UPDATE carts SET status='CONVERTED',version=version+1 WHERE id=?",c.id());
        db.update("INSERT INTO payments(order_id,method,status,provider_reference,idempotency_key,amount) VALUES(?,?,?,?,?,?)",
            order,reference==null?"COD":"DEMO_ONLINE",reference==null?"PENDING":"DEMO_APPROVED",
            reference,"checkout:"+c.id(),c.totalAmount());
        return order;
    }
    public long addLine(long order,Line l){
        return insert("INSERT INTO order_items(order_id,product_id,product_name,pack_size,quantity,unit_price) VALUES(?,?,?,?,?,?)",
            order,l.productId(),l.productName(),l.packSize(),l.quantity(),l.unitPrice());
    }
    public long owner(long id){
        return db.query("SELECT user_id FROM orders WHERE id=?",(rs,n)->rs.getLong(1),id)
            .stream().findFirst().orElseThrow(()->missing("Order"));
    }
    public boolean advance(long id,String previous,String next){
        return db.update("""
            UPDATE orders SET status=? WHERE id=?
            AND (status=? OR (status='PAID' AND ?='CONFIRMED'))
            """,next,id,previous,next)==1;
    }

    public List<Order> orders(long user){
        return list(Order.class,"SELECT * FROM orders WHERE user_id=? ORDER BY id DESC",user);
    }
    public OrderDetails order(long user,long id){
        var order=list(Order.class,"SELECT * FROM orders WHERE user_id=? AND id=?",user,id)
            .stream().findFirst().orElseThrow(()->missing("Order"));
        return new OrderDetails(order,list(OrderLine.class,
            "SELECT * FROM order_items WHERE order_id=? ORDER BY product_id",id),list(Receipt.class,"""
                SELECT o.recipient,o.delivery_phone,o.delivery_address,p.method,p.status payment_status
                FROM orders o LEFT JOIN payments p ON p.order_id=o.id
                WHERE o.id=? AND o.user_id=? ORDER BY p.id DESC LIMIT 1
                """,id,user).getFirst());
    }
    public void cancel(long user,long id){
        if(db.update("UPDATE orders SET status='CANCELLED' WHERE id=? AND user_id=? AND status='PENDING'",id,user)!=1)
            throw conflict("Only pending orders can be cancelled");
        db.update("UPDATE payments SET status='VOID' WHERE order_id=? AND status IN ('PENDING','DEMO_APPROVED')",id);
        db.update("""
            INSERT INTO inventory_transactions(product_id,order_item_id,event_key,reason,quantity_delta)
            SELECT product_id,id,CONCAT('return:',id),'RETURN',quantity FROM order_items WHERE order_id=?
            """,id);
    }
}
