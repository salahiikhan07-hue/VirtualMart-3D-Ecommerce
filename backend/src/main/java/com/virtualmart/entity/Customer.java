package com.virtualmart.entity;

import jakarta.persistence.*;

@Entity
@Table(name="users")
public class Customer {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY)
    private Long id;
    private String fullName;
    private String phone;
    private String email;
    private String passwordHash;
    private boolean enabled=true;

    protected Customer() {}
    public Customer(String name,String email,String hash) {
        this.fullName=name;
        this.email=email;
        this.passwordHash=hash;
    }
    public Long id(){return id;}
    public String hash(){return passwordHash;}
    public boolean enabled(){return enabled;}
    public String fullName(){return fullName;}
    public String phone(){return phone;}
    public String email(){return email;}
    public void edit(String name,String phone){
        this.fullName=name.strip();
        this.phone=phone;
    }
}
