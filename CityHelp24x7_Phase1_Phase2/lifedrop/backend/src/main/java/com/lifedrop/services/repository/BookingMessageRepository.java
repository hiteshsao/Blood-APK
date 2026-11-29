package com.lifedrop.services.repository;

import com.lifedrop.services.entity.BookingMessage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface BookingMessageRepository extends JpaRepository<BookingMessage, Long> {

    List<BookingMessage> findByBookingIdAndIdGreaterThanOrderByIdAsc(Long bookingId, Long afterId);

    long countByBookingIdAndSenderIdAndCreatedAtAfter(Long bookingId, Long senderId, LocalDateTime after);
}
