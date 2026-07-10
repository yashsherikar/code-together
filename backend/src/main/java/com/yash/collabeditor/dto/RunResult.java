package com.yash.collabeditor.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class RunResult {
    private String status;       // e.g. "Accepted", "Compilation Error", "Runtime Error", ...
    private String stdout;
    private String stderr;
    private String compileOutput;
    private String time;         // seconds, as returned by Judge0
    private String memory;       // KB, as returned by Judge0
    private String triggeredBy;
}
