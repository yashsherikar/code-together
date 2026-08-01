package com.yash.collabeditor.repository;

import com.yash.collabeditor.entity.RoomEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface RoomRepository extends JpaRepository<RoomEntity, String> {
    List<RoomEntity> findByOwnerIdOrderByUpdatedAtDesc(UUID ownerId);
}
