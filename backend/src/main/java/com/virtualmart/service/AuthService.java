package com.virtualmart.service;

import com.virtualmart.dto.Api.*;
import com.virtualmart.entity.Customer;
import com.virtualmart.repository.Customers;
import java.time.Instant;
import java.util.Locale;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import static com.virtualmart.exception.Errors.*;

@Service
public class AuthService {
    private final Customers users;
    private final BCryptPasswordEncoder passwords;
    private final JwtEncoder tokens;
    private final JdbcClient sql;
    public AuthService(Customers users,BCryptPasswordEncoder passwords,JwtEncoder tokens,JdbcClient sql){
        this.users=users;this.passwords=passwords;this.tokens=tokens;this.sql=sql;
    }
    @org.springframework.beans.factory.annotation.Value("${VM_ADMIN_SETUP_KEY:}")
    private String setupKey;

    @Transactional
    public void createAdmin(Registration r,String key,boolean authorized){
        if(!authorized){
            if(setupKey.isBlank() || setupKey.length()<32 || key==null ||
                !java.security.MessageDigest.isEqual(setupKey.getBytes(java.nio.charset.StandardCharsets.UTF_8),
                    key.getBytes(java.nio.charset.StandardCharsets.UTF_8)))
                throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Use your private administrator setup link.");
        }
        long role=sql.sql("SELECT id FROM roles WHERE code='ADMIN' FOR UPDATE")
            .query(Long.class).optional().orElseThrow(()->conflict("Initialize the admin role first"));
        if(!authorized && !sql.sql("SELECT user_id FROM user_roles WHERE role_id=? LIMIT 1 FOR UPDATE")
            .param(role).query(Long.class).list().isEmpty())
            throw conflict("An administrator already exists. Sign in or ask an administrator to create your account.");
        validateLength(r.password());
        String email=r.email().toLowerCase(Locale.ROOT);
        if(users.findByEmail(email).isPresent())throw conflict("This email is already registered. Use a different email.");
        var user=users.saveAndFlush(new Customer(r.fullName().strip(),email,passwords.encode(r.password())));
        sql.sql("INSERT INTO user_roles(user_id,role_id) VALUES(?,?)").param(user.id()).param(role).update();
    }

    @Transactional
    public Token register(Registration r){
        validateLength(r.password());
        var user=users.saveAndFlush(new Customer(r.fullName().strip(),r.email().toLowerCase(Locale.ROOT),passwords.encode(r.password())));
        if(sql.sql("INSERT INTO user_roles(user_id,role_id) SELECT ?,id FROM roles WHERE code='CUSTOMER'")
            .param(user.id()).update()!=1)throw conflict("Initialize catalogue roles first");
        return issue(user);
    }
    private void validateLength(String password){
        if(password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length>72)throw bad("Password exceeds 72 UTF-8 bytes");
    }
    public Token login(Login r){
        validateLength(r.password());
        var user=users.findByEmail(r.email().toLowerCase(Locale.ROOT))
            .filter(c->c.enabled()&&passwords.matches(r.password(),c.hash()))
            .orElseThrow(()->new ResponseStatusException(HttpStatus.UNAUTHORIZED,"Invalid credentials"));
        return issue(user);
    }
    private Token issue(Customer user){
        var now=Instant.now();
        var claims=JwtClaimsSet.builder().issuer("virtualmart").subject(user.id().toString())
            .issuedAt(now).expiresAt(now.plusSeconds(3600)).claim("roles",users.roles(user.id())).build();
        var header=JwsHeader.with(MacAlgorithm.HS256).build();
        return new Token(tokens.encode(JwtEncoderParameters.from(header,claims)).getTokenValue(),3600);
    }
    @Transactional
    public Profile profile(long id,ProfileUpdate change){
        var user=users.findById(id).filter(Customer::enabled).orElseThrow(()->missing("Account"));
        if(change!=null) user.edit(change.fullName(),change.phone());
        return new Profile(id,user.fullName(),user.email(),user.phone());
    }
}
