package com.demo.orderengine.dto;

import com.demo.orderengine.domain.CancellationReasonCategory;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CancelOrderRequest(
        @NotNull CancellationReasonCategory reasonCategory,
        @Size(max = 500) String reasonDetail
) {}
