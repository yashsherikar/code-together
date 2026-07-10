package com.yash.collabeditor.dto;

import lombok.Data;

@Data
public class RunRequest {
    private String language;
    private String code;
    private String stdin;
    /** Display name of whoever clicked "Run", so the room can see who triggered it. */
    private String triggeredBy;
}
