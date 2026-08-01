package com.yash.collabeditor.service;

import com.yash.collabeditor.entity.RoomEntity;
import com.yash.collabeditor.model.Room;
import com.yash.collabeditor.repository.RoomRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

/**
 * Periodically flushes dirty in-memory rooms to the database — the same
 * "autosave every few seconds" pattern editors like VS Code use, rather
 * than writing to disk (or here, the DB) on every single keystroke.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class RoomPersistenceService {

    private final RoomService roomService;
    private final RoomRepository roomRepository;

    @Scheduled(fixedRateString = "${app.room.autosave-interval-ms:5000}")
    @Transactional
    public void flushDirtyRooms() {
        roomService.activeRooms().forEach((roomId, room) -> {
            if (!room.isDirty()) return;

            roomRepository.findById(roomId).ifPresent(entity -> {
                entity.setContent(room.getContent());
                entity.setLanguage(room.getLanguage());
                entity.setTitle(room.getTitle());
                entity.setUpdatedAt(Instant.now());
                roomRepository.save(entity);
                room.markClean();
            });
        });
    }
}
