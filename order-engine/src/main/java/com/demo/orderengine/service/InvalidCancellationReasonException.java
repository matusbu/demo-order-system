package com.demo.orderengine.service;

public class InvalidCancellationReasonException extends RuntimeException {

    public InvalidCancellationReasonException(String message) {
        super(message);
    }
}
