package com.yash.collabeditor.dto;

import com.yash.collabeditor.model.Participant;
import lombok.AllArgsConstructor;
import lombok.Data;

import java.util.Collection;

@Data
@AllArgsConstructor
public class RoomSnapshot {
    private String roomId;
    private String content;
    private String language;
    private long revision;
    private Collection<Participant> participants;
    private String yourSessionId;
}
