package com.lifedrop.exception;

/**
 * Blood requesters and donors must have a profile photo. The API answers 400 with
 * data.code = "PHOTO_REQUIRED" so the apps can open the photo picker straight away.
 */
public class PhotoRequiredException extends BadRequestException {

    public static final String CODE = "PHOTO_REQUIRED";

    public PhotoRequiredException(String message) {
        super(message);
    }
}
