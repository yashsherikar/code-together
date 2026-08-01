package com.yash.collabeditor.controller;

import com.yash.collabeditor.dto.RoomSummary;
import com.yash.collabeditor.entity.User;
import com.yash.collabeditor.model.Room;
import com.yash.collabeditor.service.RoomService;
import com.yash.collabeditor.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/rooms")
@RequiredArgsConstructor
public class RoomRestController {

    private final RoomService roomService;
    private final UserService userService;

    @PostMapping
    public ResponseEntity<Map<String, String>> createRoom(Authentication authentication) {
        Room room = roomService.createRoom(resolveOwnerId(authentication));
        return ResponseEntity.ok(Map.of("roomId", room.getRoomId()));
    }

    @GetMapping("/{roomId}/exists")
    public ResponseEntity<Map<String, Boolean>> roomExists(@PathVariable String roomId) {
        boolean exists = roomService.roomExists(roomId.toUpperCase());
        return ResponseEntity.ok(Map.of("exists", exists));
    }

    /** Requires auth — enforced in SecurityConfig. Returns the logged-in user's saved rooms. */
    @GetMapping("/mine")
    public ResponseEntity<List<RoomSummary>> myRooms(Authentication authentication) {
        User user = userService.requireByUsername(authentication.getName());
        return ResponseEntity.ok(roomService.getRoomsForUser(user.getId()));
    }

    private UUID resolveOwnerId(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) return null;
        // Anonymous auth objects (e.g. from permitAll endpoints with no token) have
        // "anonymousUser" as the principal name — guard against treating that as a user.
        String name = authentication.getName();
        if (name == null || name.equals("anonymousUser")) return null;
        try {
            return userService.requireByUsername(name).getId();
        } catch (IllegalArgumentException e) {
            return null;
        }
    }
}
