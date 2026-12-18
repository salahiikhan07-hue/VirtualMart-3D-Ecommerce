package com.virtualmart.service;

import com.virtualmart.dto.Api.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.util.HexFormat;
import java.util.UUID;

// Local sandbox only. No card data, network calls or real settlement.
@Component
public class DemoGateway {
    private final String secret;

    public DemoGateway(@Value("${VM_SANDBOX_SECRET:}") String secret) {
        if (!secret.isBlank() && (!secret.startsWith("vm_test_") || secret.length()<40))
            throw new IllegalArgumentException("Use a VirtualMart test secret only");
        this.secret=secret;
    }

    public String authorize(Cart cart, DemoOutcome outcome) {
        if(outcome==null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Choose a demo result");
        if(outcome==DemoOutcome.DECLINE)
            throw new ResponseStatusException(HttpStatus.PAYMENT_REQUIRED,"Demo payment declined. No money moved. Retry or choose cash on delivery.");
        if(secret.isBlank()) return "demo-"+UUID.randomUUID();
        try {
            Mac signer=Mac.getInstance("HmacSHA256");
            signer.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8),"HmacSHA256"));
            String payload="INR:"+cart.id()+":"+cart.version()+":"+cart.totalAmount().toPlainString();
            return "demo-"+HexFormat.of().formatHex(signer.doFinal(payload.getBytes(StandardCharsets.UTF_8)));
        } catch(GeneralSecurityException e) {
            throw new IllegalStateException("Sandbox unavailable",e);
        }
    }
}