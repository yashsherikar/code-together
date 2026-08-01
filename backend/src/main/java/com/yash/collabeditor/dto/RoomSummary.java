package com.yash.collabeditor.dto;

import lombok.AllArgsConstructor;
import lombok.Data;

import java.time.Instant;

@Data
@AllArgsConstructor
public class RoomSummary {
    private String roomId;
    private String title;
    private String language;
    private Instant updatedAt;
    /** A short preview of the code, so the "My Rooms" list isn't just blank titles. */
    private String preview;
}
