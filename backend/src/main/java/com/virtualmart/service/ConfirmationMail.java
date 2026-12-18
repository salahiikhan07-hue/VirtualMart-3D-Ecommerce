package com.virtualmart.service;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@EnableScheduling
@org.springframework.boot.autoconfigure.condition.ConditionalOnProperty(name="vm.mail.enabled",havingValue="true",matchIfMissing=true)
public class ConfirmationMail {
    private final JdbcTemplate db;
    private final ObjectProvider<JavaMailSender> mail;
    private final String from;

    public ConfirmationMail(JdbcTemplate db,ObjectProvider<JavaMailSender> mail,@Value("${VM_MAIL_FROM:}") String from){
        this.db=db;this.mail=mail;this.from=from;
    }

    // Commit the order first. A mail outage must never roll back checkout.
    @Scheduled(fixedDelayString="${VM_MAIL_INTERVAL_MS:2000}",initialDelay=3000)
    @Transactional
    public void sendNext(){
        var queue=db.queryForList("""
            SELECT id,order_id,retries FROM order_events WHERE mail_state='QUEUED'
            AND retry_at<=UTC_TIMESTAMP(6) ORDER BY id LIMIT 1 FOR UPDATE
            """);
        if(queue.isEmpty())return;
        var event=queue.getFirst();
        var order=db.queryForMap("""
            SELECT u.email,o.order_number,o.total_amount,
            (SELECT SUM(quantity) FROM order_items i WHERE i.order_id=o.id) AS units,
            (SELECT method FROM payments p WHERE p.order_id=o.id ORDER BY p.id DESC LIMIT 1) AS method
            FROM orders o JOIN users u ON u.id=o.user_id WHERE o.id=?
            """,event.get("order_id"));
        var msg=new SimpleMailMessage();
        msg.setTo(order.get("email").toString());
        msg.setSubject("VirtualMart order confirmation "+order.get("order_number"));
        msg.setText("Thank you for shopping with VirtualMart. We received order "+order.get("order_number")+
            " for "+order.get("units")+" items. Total INR "+order.get("total_amount")+". "+
            ("DEMO_ONLINE".equals(order.get("method"))?"Demo payment only. No money moved.":"Payment method: "+order.get("method")+".")+
            " Check My Orders for delivery updates.");
        String state="LOCAL";
        if(!from.isBlank()){
            try{
                msg.setFrom(from);
                mail.getObject().send(msg);
                state="SENT";
            }catch(RuntimeException failure){
                state=((Number)event.get("retries")).intValue()>=4?"FAILED":"QUEUED";
            }
        }
        db.update("""
            UPDATE order_events SET mail_state=?,message_body=?,retries=retries+1,
            retry_at=UTC_TIMESTAMP()+INTERVAL 2 MINUTE WHERE id=?
            """,state,msg.getText(),event.get("id"));
    }
}