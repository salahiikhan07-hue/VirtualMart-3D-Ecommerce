package com.virtualmart.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public final class Api {
    private Api() {}
    public record Registration(@NotBlank @Size(max=150) String fullName,
        @NotBlank @Email @Size(max=254) String email,
        @NotBlank @Size(min=10,max=72) String password) {}
    public record Login(@NotBlank @Email @Size(max=254) String email,
        @NotBlank @Size(max=72) String password) {}
    public record Token(String accessToken, long expiresIn) {}
    public record Category(long id,String slug,String name,String description) {}
    public record Product(long id,long categoryId,String sku,String name,String description,
        String packSize,BigDecimal price,BigDecimal mrp,long stockQuantity,String imageUri) {}
    public record Image(String uri,String altText,int sortOrder) {}
    public record Asset(String assetFormat,String assetUri,int lod,BigDecimal scaleFactor) {}
    public record Details(Product product,List<Image> images,List<Asset> assets) {}
    public record Page<T>(List<T> content,int page,int size,long totalElements,long totalPages) {}
    public record Aisle(long id,String code,String name,long categoryId) {}
    public record Shelf(long id,long aisleId,String code,BigDecimal originX,BigDecimal originY,
        BigDecimal originZ,BigDecimal yawDegrees,BigDecimal widthM,BigDecimal depthM) {}
    public record Position(long id,long shelfId,long productId,int slotNumber,BigDecimal localX,
        BigDecimal localY,BigDecimal localZ,BigDecimal yawDegrees,int facings) {}
    public record Stock(long productId,String sku,long stockQuantity) {}
    public record Adjustment(@NotNull @Min(-1000000) @Max(1000000) Integer delta,
        @NotBlank @Pattern(regexp="[a-zA-Z0-9_-]{8,90}") String requestId) {}
    public record AddressInput(@NotBlank @Size(max=50) String label,
        @NotBlank @Size(max=120) String recipient,@NotBlank @Pattern(regexp="[+]?[0-9]{10,15}") String phone,
        @NotBlank @Size(max=200) String line1,@Size(max=200) String line2,
        @NotBlank @Size(max=100) String city,@NotBlank @Size(max=100) String stateName,
        @NotBlank @Pattern(regexp="[1-9][0-9]{5}") String pinCode) {}
    public record Address(long id,String label,String recipient,String phone,String line1,
        String line2,String city,String stateName,String pinCode) {
        public String formatted() {
            return line1 + (line2==null||line2.isBlank()?"":", "+line2)+", "+city+", "+stateName+" "+pinCode;
        }
    }
    public record CartEntry(@NotNull @Positive Long productId,@NotNull @Min(1) @Max(9999) Integer quantity) {}
    public record CartUpdate(@Positive Long cartId,@NotNull @PositiveOrZero Long version,
        @NotNull @Size(max=200) List<@NotNull @jakarta.validation.Valid CartEntry> items) {}
    public record Quantity(@NotNull @Min(1) @Max(9999) Integer quantity) {}
    public record Line(long productId,String productName,String packSize,int quantity,
        BigDecimal unitPrice,BigDecimal mrp) {}
    public record Cart(Long id,long version,List<Line> items,BigDecimal subtotal,
        BigDecimal discount,BigDecimal deliveryFee,BigDecimal totalAmount) {}
    public enum PaymentMethod { COD, DEMO_ONLINE }
    public enum DemoOutcome { APPROVE, DECLINE }
    public record Checkout(@NotNull @Positive Long addressId,@NotNull @Positive Long cartId,
        @NotNull @PositiveOrZero Long version, @Positive BigDecimal expectedTotal,
        PaymentMethod paymentMethod, DemoOutcome demoOutcome) {}
    public enum DeliveryStage { CONFIRMED, PACKED, SHIPPED, DELIVERED, CANCELLED }
    public record Fulfillment(@NotNull DeliveryStage status) {}
    public record Order(long id,String orderNumber,String status,BigDecimal subtotal,
        BigDecimal discount,BigDecimal deliveryFee,BigDecimal totalAmount,LocalDateTime createdAt,LocalDateTime updatedAt) {}
    public record OrderLine(long productId,String productName,String packSize,int quantity,BigDecimal unitPrice) {}
    public record Receipt(String recipient,String deliveryPhone,String deliveryAddress,String method,String paymentStatus) {}
    public record OrderDetails(Order order,List<OrderLine> items,Receipt receipt) {}
    public record Profile(long id,String fullName,String email,String phone) {}
    public record ProfileUpdate(@NotBlank @Size(max=150) String fullName,
        @Pattern(regexp="[+]?[0-9]{10,15}") String phone) {}
}
