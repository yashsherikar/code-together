package com.yash.collabeditor.dto;

import lombok.Data;

@Data
public class CursorMessage {
    private int line;
    private int column;
}
