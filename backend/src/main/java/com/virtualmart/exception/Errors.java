package com.virtualmart.exception;

import jakarta.servlet.http.*;
import jakarta.validation.ConstraintViolationException;
import org.springframework.dao.*;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.ErrorResponse;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.beans.TypeMismatchException;
import org.slf4j.LoggerFactory;

@RestControllerAdvice
public class Errors {
    public static ResponseStatusException conflict(String message){
        return new ResponseStatusException(HttpStatus.CONFLICT,message);
    }
    public static ResponseStatusException missing(String resource){
        return new ResponseStatusException(HttpStatus.NOT_FOUND,resource+" not found");
    }
    public static ResponseStatusException bad(String message){
        return new ResponseStatusException(HttpStatus.BAD_REQUEST,message);
    }
    @ExceptionHandler(Exception.class)
    public ProblemDetail handle(Exception e,HttpServletRequest request){
        if(e instanceof ResponseStatusException ex) return ex.getBody();
        if(e instanceof MethodArgumentNotValidException invalid){
            var body=ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST,"Invalid request fields");
            body.setProperty("errors",invalid.getFieldErrors().stream()
                .map(f->f.getField()+" "+f.getDefaultMessage()).toList());
            return body;
        }
        if(e instanceof ConstraintViolationException || e instanceof HandlerMethodValidationException ||
           e instanceof TypeMismatchException || e instanceof HttpMessageNotReadableException)
            return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST,"Invalid parameter or JSON body");
        if(e instanceof ErrorResponse ex) return ex.getBody();
        if(e instanceof DataIntegrityViolationException || e instanceof ConcurrencyFailureException)
            return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT,"Conflicting data or concurrent update");
        LoggerFactory.getLogger(Errors.class).error("Request failed: {}",request.getRequestURI(),e);
        return ProblemDetail.forStatusAndDetail(HttpStatus.INTERNAL_SERVER_ERROR,"Internal server error");
    }
}
