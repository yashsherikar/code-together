package com.yash.collabeditor.dto;

import lombok.Data;

@Data
public class RunRequest {
    private String language;
    private String code;
    private String stdin;
    private String triggeredBy;
}
