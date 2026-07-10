package com.yash.collabeditor.dto;

import lombok.AllArgsConstructor;
import lombok.Data;

@Data
@AllArgsConstructor
public class CursorBroadcast {
    private String sessionId;
    private int line;
    private int column;
}
