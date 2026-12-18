package com.virtualmart.entity;

/** Locked aggregate identity used only inside the persistence and service layers. */
public record ActiveCart(long id,long version) {}
