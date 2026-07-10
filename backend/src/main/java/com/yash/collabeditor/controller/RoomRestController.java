package com.yash.collabeditor.controller;

import com.yash.collabeditor.model.Room;
import com.yash.collabeditor.service.RoomService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/rooms")
@RequiredArgsConstructor
public class RoomRestController {

    private final RoomService roomService;

    @PostMapping
    public ResponseEntity<Map<String, String>> createRoom() {
        Room room = roomService.createRoom();
        return ResponseEntity.ok(Map.of("roomId", room.getRoomId()));
    }

    @GetMapping("/{roomId}/exists")
    public ResponseEntity<Map<String, Boolean>> roomExists(@PathVariable String roomId) {
        boolean exists = roomService.roomExists(roomId.toUpperCase());
        return ResponseEntity.ok(Map.of("exists", exists));
    }
}
