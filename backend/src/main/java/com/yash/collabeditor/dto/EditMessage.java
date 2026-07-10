package com.yash.collabeditor.dto;

import lombok.Data;

@Data
public class EditMessage {
    private String content;
    private String originSessionId;
    private long revision;
}
