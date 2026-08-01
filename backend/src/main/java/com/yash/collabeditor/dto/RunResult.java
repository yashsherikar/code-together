package com.yash.collabeditor.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class RunResult {
    private String status;
    private String stdout;
    private String stderr;
    private String compileOutput;
    private String time;
    private String memory;
    private String triggeredBy;
}
