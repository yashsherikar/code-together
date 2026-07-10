package com.yash.collabeditor.model;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class Participant {
    private String sessionId;
    private String name;
    private String color;

    // Cursor / selection position in the editor, in Monaco's {lineNumber, column} shape.
    private int cursorLine = 1;
    private int cursorColumn = 1;
}
