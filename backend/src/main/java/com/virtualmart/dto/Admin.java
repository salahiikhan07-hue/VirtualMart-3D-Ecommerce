package com.virtualmart.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public final class Admin {
    private Admin(){}
    public record CategoryInput(@Positive Long id,@NotBlank @Size(max=100) String name,
        @NotBlank @Size(max=80) @Pattern(regexp="[a-z0-9-]+") String slug,@Size(max=500) String description){}
    public record ProductInput(@Positive Long id,@Positive long categoryId,@NotBlank @Size(max=150) String name,
        @NotBlank @Size(max=40) String sku,@NotBlank @Size(max=50) String packSize,
        @NotBlank @Size(max=4000) String description,
        @NotNull @Positive @Digits(integer=10,fraction=2) BigDecimal price,
        @NotNull @Positive @Digits(integer=10,fraction=2) BigDecimal mrp,
        @Size(max=512) @Pattern(regexp="^(?:https://[^\\s]+|/[a-zA-Z0-9_-][a-zA-Z0-9_./-]*)?$") String imageUri,
        @NotNull Boolean active){}
    public record CustomerInput(@Positive long id,@NotNull Boolean enabled){}
    public record Placement(@Positive Long id,@Positive long productId,@Positive long shelfId,
        @Min(1) @Max(65535) int slotNumber,@NotNull BigDecimal localX,
        @NotNull @DecimalMin("0.18") @DecimalMax("2.1") BigDecimal localY,@NotNull BigDecimal localZ,
        @Min(-360) @Max(360) double yawDegrees,@Min(1) @Max(12) int facings){}
}