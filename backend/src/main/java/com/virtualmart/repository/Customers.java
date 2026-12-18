package com.virtualmart.repository;

import com.virtualmart.entity.Customer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.*;

public interface Customers extends JpaRepository<Customer, Long> {
    Optional<Customer> findByEmail(String email);

    @Query(value="SELECT r.code FROM roles r JOIN user_roles u ON u.role_id=r.id WHERE u.user_id=?1",nativeQuery=true)
    List<String> roles(long id);

    @Query(value="SELECT id FROM users WHERE id=?1 AND enabled=1 FOR UPDATE",nativeQuery=true)
    Optional<Long> lock(long id);
}
