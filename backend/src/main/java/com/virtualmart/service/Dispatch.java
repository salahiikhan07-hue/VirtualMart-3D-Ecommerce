package com.virtualmart.service;

import com.virtualmart.dto.Api.*;
import com.virtualmart.entity.Customer;
import com.virtualmart.repository.Customers;
import java.util.*;
import java.security.SecureRandom;
import java.nio.charset.StandardCharsets;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import static com.virtualmart.exception.Errors.*;

@Service
@Transactional
public class Dispatch {
    private final JdbcTemplate db;
    private final Customers users;
    private final BCryptPasswordEncoder encoder;
    private final SecureRandom random=new SecureRandom();

    public Dispatch(JdbcTemplate db,Customers users,BCryptPasswordEncoder encoder){
        this.db=db;this.users=users;this.encoder=encoder;
    }
    public long create(Registration input){
        if(input.password().getBytes(StandardCharsets.UTF_8).length>72)throw bad("Password exceeds 72 bytes");
        var user=users.saveAndFlush(new Customer(input.fullName().strip(),input.email().toLowerCase(Locale.ROOT),encoder.encode(input.password())));
        if(db.update("INSERT INTO user_roles(user_id,role_id) SELECT ?,id FROM roles WHERE code='DRIVER'",user.id())!=1)
            throw conflict("Delivery role unavailable");
        return user.id();
    }
    public void event(long id,String kind){
        db.update("INSERT INTO order_events(order_id,kind,mail_state) VALUES(?,?,?)",id,kind,kind.equals("PLACED")?"QUEUED":"NONE");
    }
    private String lock(long id){
        return db.query("SELECT status FROM orders WHERE id=? FOR UPDATE",(r,n)->r.getString(1),id)
            .stream().findFirst().orElseThrow(()->missing("Order"));
    }
    public void guard(long id,DeliveryStage stage){
        lock(id);
        if(stage==DeliveryStage.DELIVERED && db.queryForObject("SELECT COUNT(*) FROM deliveries WHERE order_id=?",Integer.class,id)>0)
            throw conflict("Assigned deliveries require the customer's code through the partner dashboard.");
    }
    public void assign(long id,long driver){
        if(!List.of("CONFIRMED","PACKED","SHIPPED").contains(lock(id)))throw conflict("Confirm the order before assignment");
        if(!users.roles(driver).contains("DRIVER")||users.findById(driver).filter(Customer::enabled).isEmpty())throw missing("Delivery partner");
        db.update("""
            INSERT INTO deliveries(order_id,driver_id) VALUES(?,?)
            ON DUPLICATE KEY UPDATE driver_id=?,assigned_at=UTC_TIMESTAMP(6),latitude=NULL,longitude=NULL,
            located_at=NULL,code_hash=NULL,expires_at=NULL,attempts=0
            """,id,driver,driver);
        event(id,"ASSIGNED");
    }
    public List<Map<String,Object>> jobs(long driver){
        return db.queryForList("""
            SELECT o.id,o.order_number AS number,o.recipient,o.delivery_address AS address,o.delivery_phone AS phone,
            o.status,o.total_amount AS amount,(SELECT p.method FROM payments p WHERE p.order_id=o.id ORDER BY p.id DESC LIMIT 1) AS method
            FROM deliveries d JOIN orders o ON o.id=d.order_id WHERE d.driver_id=? AND o.status IN ('CONFIRMED','PACKED','SHIPPED')
            ORDER BY d.assigned_at
            """,driver);
    }
    public void location(long driver,long id,Double lat,Double lon){
        if(db.update("""
            UPDATE deliveries d JOIN orders o ON o.id=d.order_id SET d.latitude=?,d.longitude=?,
            d.located_at=IF(? IS NULL,NULL,UTC_TIMESTAMP(6))
            WHERE d.driver_id=? AND d.order_id=? AND o.status='SHIPPED'
            """,lat,lon,lat,driver,id)!=1)throw missing("Active delivery");
    }
    public Map<String,Object> track(long user,long id){
        return db.queryForList("""
            SELECT u.full_name AS partner,
            IF(d.located_at>UTC_TIMESTAMP()-INTERVAL 60 SECOND,d.latitude,NULL) AS latitude,
            IF(d.located_at>UTC_TIMESTAMP()-INTERVAL 60 SECOND,d.longitude,NULL) AS longitude,
            d.located_at AS locatedAt
            FROM orders o LEFT JOIN deliveries d ON d.order_id=o.id AND o.status IN ('CONFIRMED','PACKED','SHIPPED')
            LEFT JOIN users u ON u.id=d.driver_id WHERE o.user_id=? AND o.id=?
            """,user,id).stream().findFirst().orElseThrow(()->missing("Order"));
    }
    public String issue(long user,long id){
        String code=String.format(Locale.ROOT,"%06d",random.nextInt(1000000));
        if(db.update("""
            UPDATE deliveries d JOIN orders o ON o.id=d.order_id
            SET d.code_hash=?,d.attempts=0,d.expires_at=UTC_TIMESTAMP()+INTERVAL 10 MINUTE
            WHERE o.user_id=? AND o.id=? AND o.status='SHIPPED'
            """,encoder.encode(code),user,id)!=1)throw missing("Active delivery");
        return code;
    }
    public boolean complete(long driver,long id,String code){
        if(!lock(id).equals("SHIPPED"))throw conflict("Delivery is not active");
        var hashes=db.query("""
            SELECT code_hash FROM deliveries WHERE driver_id=? AND order_id=? AND attempts<5
            AND expires_at>UTC_TIMESTAMP() FOR UPDATE
            """,(r,n)->r.getString(1),driver,id);
        if(hashes.isEmpty())return false;
        if(!encoder.matches(code,hashes.getFirst())){
            db.update("UPDATE deliveries SET attempts=attempts+1 WHERE order_id=?",id);
            return false;
        }
        db.update("""
            UPDATE deliveries SET delivered_at=UTC_TIMESTAMP(6),latitude=NULL,longitude=NULL,
            located_at=NULL,code_hash=NULL,expires_at=NULL WHERE order_id=?
            """,id);
        db.update("UPDATE orders SET status='DELIVERED' WHERE id=?",id);
        event(id,"DELIVERED");
        return true;
    }
    public List<Map<String,Object>> events(long user){
        return db.queryForList("""
            SELECT e.id,e.kind,e.created_at AS created,e.message_body AS body,e.order_id AS orderId,o.order_number AS number,
            CASE WHEN e.kind='PLACED' THEN e.mail_state END AS mailState
            FROM order_events e JOIN orders o ON o.id=e.order_id
            WHERE o.user_id=? ORDER BY e.id DESC LIMIT 30
            """,user);
    }
}