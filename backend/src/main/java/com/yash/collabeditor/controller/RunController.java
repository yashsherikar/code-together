package com.yash.collabeditor.controller;

import com.yash.collabeditor.dto.RunRequest;
import com.yash.collabeditor.dto.RunResult;
import com.yash.collabeditor.service.Judge0Service;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/rooms")
@RequiredArgsConstructor
public class RunController {

    private final Judge0Service judge0Service;
    private final SimpMessagingTemplate messagingTemplate;

    @PostMapping("/{roomId}/run")
    public ResponseEntity<RunResult> run(@PathVariable String roomId, @RequestBody RunRequest request) {
        RunResult result = judge0Service.run(
                request.getLanguage(),
                request.getCode(),
                request.getStdin(),
                request.getTriggeredBy()
        );

        // Broadcast to everyone in the room (including the person who clicked Run),
        // so the output panel stays in sync for the whole session.
        messagingTemplate.convertAndSend("/topic/room/" + roomId.toUpperCase() + "/run", result);

        return ResponseEntity.ok(result);
    }
}
