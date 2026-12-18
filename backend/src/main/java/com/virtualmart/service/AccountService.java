package com.virtualmart.service;

import com.virtualmart.dto.Api.*;
import com.virtualmart.entity.ActiveCart;
import com.virtualmart.repository.*;
import java.util.List;
import java.math.BigDecimal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import static com.virtualmart.exception.Errors.*;

@Service
@Transactional(isolation=Isolation.READ_COMMITTED)
public class AccountService {
    private final AccountRepository account;
    private final Customers users;
    private final StoreRepository store;
    private final DemoGateway gateway;
    private final Dispatch dispatch;
    public AccountService(Dispatch dispatch,DemoGateway gateway,AccountRepository account,Customers users,StoreRepository store){
        this.dispatch=dispatch;this.gateway=gateway;this.account=account;this.users=users;this.store=store;
    }
    private void lock(long user){users.lock(user).orElseThrow(()->missing("Account"));}
    public List<Address> addresses(long user){return account.addresses(user);}
    public Address address(long user,long id){return account.address(user,id);}
    public Address save(long user,Long id,AddressInput input){
        lock(user);
        return account.address(user,account.saveAddress(user,id,input));
    }
    public void delete(long user,long id){lock(user);account.deleteAddress(user,id);}

    public Cart cart(long user){
        lock(user);
        return quote(account.active(user).orElse(null));
    }
    private Cart quote(ActiveCart cart){
        List<Line> lines=cart==null?List.of():account.lines(cart.id());
        BigDecimal list=BigDecimal.ZERO,net=BigDecimal.ZERO;
        for(var line:lines){
            var qty=BigDecimal.valueOf(line.quantity());
            list=list.add(line.mrp().multiply(qty));
            net=net.add(line.unitPrice().multiply(qty));
        }
        var fee=lines.isEmpty()||net.compareTo(BigDecimal.valueOf(500))>=0?BigDecimal.ZERO:BigDecimal.valueOf(40);
        return new Cart(cart==null?null:cart.id(),cart==null?0:cart.version(),lines,list,list.subtract(net),fee,net.add(fee));
    }
    public Cart replace(long user,CartUpdate request){
        lock(user);
        var active=account.active(user).orElse(null);
        if(active==null ? request.cartId()!=null||request.version()!=0 :
            !Long.valueOf(active.id()).equals(request.cartId())||active.version()!=request.version())
            throw conflict("Refresh your cart before synchronization");
        var lines=new java.util.TreeMap<Long,Integer>();
        for(var entry:request.items()){
            if(lines.put(entry.productId(),entry.quantity())!=null)throw bad("Duplicate product ID");
        }
        for(var line:lines.entrySet()){
            if(!store.lockProduct(line.getKey())||store.stock(line.getKey()).stockQuantity()<line.getValue())
                throw conflict("Unavailable product: "+line.getKey());
        }
        if(active==null&&lines.isEmpty())return quote(null);
        long cart=active==null?account.createCart(user).id():active.id();
        account.remove(cart,null);
        lines.forEach((id,qty)->account.setItem(cart,id,qty));
        return quote(account.active(user).orElseThrow());
    }
    public Cart set(long user,long product,int quantity){
        lock(user);
        if(!store.lockProduct(product))throw conflict("Product unavailable");
        if(store.stock(product).stockQuantity()<quantity)throw conflict("Insufficient stock");
        var cart=account.active(user).orElseGet(()->account.createCart(user));
        account.setItem(cart.id(),product,quantity);
        return quote(account.active(user).orElseThrow());
    }
    public void remove(long user,Long product){
        lock(user);
        var active=account.active(user);
        if(active.isPresent())account.remove(active.get().id(),product);
        else if(product!=null)throw missing("Cart item");
    }
    public List<Order> orders(long user){return account.orders(user);}
    public OrderDetails order(long user,long id){return account.order(user,id);}
    public void advance(long id, DeliveryStage stage){
        if(stage==DeliveryStage.CANCELLED){
            long owner=account.owner(id);
            cancel(owner,id);
            return;
        }
        String previous=switch(stage){
            case CANCELLED -> throw conflict("Already cancelled");
            case CONFIRMED -> "PENDING";
            case PACKED -> "CONFIRMED";
            case SHIPPED -> "PACKED";
            case DELIVERED -> "SHIPPED";
        };
        dispatch.guard(id,stage);
        if(!account.advance(id,previous,stage.name()))
            throw conflict("Order unavailable or delivery stage out of sequence");
        dispatch.event(id,stage.name());
    }

    public OrderDetails checkout(long user,Checkout request){
        lock(user);
        var address=account.address(user,request.addressId());
        var active=account.active(user).orElseThrow(()->conflict("No active cart"));
        if(active.id()!=request.cartId()||active.version()!=request.version())throw conflict("Refresh your cart before checkout");
        var lines=account.lines(active.id());
        if(lines.isEmpty())throw conflict("Cart is empty");
        // Lock in ascending product ID order, then price the locked products.
        for(var line:lines){
            if(!store.lockProduct(line.productId())||store.stock(line.productId()).stockQuantity()<line.quantity())
                throw conflict("Unavailable product: "+line.productId());
        }
        var cart=quote(active);
        if(request.expectedTotal()!=null && cart.totalAmount().compareTo(request.expectedTotal())!=0)
            throw conflict("Prices changed. Reload checkout to review the new total.");
        String reference=request.paymentMethod()==PaymentMethod.DEMO_ONLINE
            ? gateway.authorize(cart,request.demoOutcome()) : null;
        long order=account.place(user,address,cart,reference);
        for(var line:cart.items()){
            long id=account.addLine(order,line);
            store.movement(line.productId(),id,"sale:"+id,"SALE",-line.quantity());
        }
        dispatch.event(order,"PLACED");
        return account.order(user,order);
    }
    public OrderDetails cancel(long user,long id){
        lock(user);
        var details=account.order(user,id);
        for(var line:details.items())store.lockProduct(line.productId());
        account.cancel(user,id);
        dispatch.event(id,"CANCELLED");
        return account.order(user,id);
    }
}
