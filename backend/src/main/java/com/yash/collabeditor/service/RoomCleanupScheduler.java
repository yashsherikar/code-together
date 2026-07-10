package com.yash.collabeditor.service;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;

@Component
@RequiredArgsConstructor
public class RoomCleanupScheduler {

    private final RoomService roomService;

    @Value("${app.room.inactive-ttl-minutes:120}")
    private long ttlMinutes;

    @Scheduled(fixedRate = 10 * 60 * 1000) // every 10 minutes
    public void sweep() {
        roomService.evictStaleRooms(Duration.ofMinutes(ttlMinutes));
    }
}
