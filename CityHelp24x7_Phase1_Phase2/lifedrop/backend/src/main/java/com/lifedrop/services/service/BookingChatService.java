package com.lifedrop.services.service;

import com.lifedrop.exception.BadRequestException;
import com.lifedrop.exception.ForbiddenException;
import com.lifedrop.exception.RateLimitException;
import com.lifedrop.exception.ResourceNotFoundException;
import com.lifedrop.services.entity.Booking;
import com.lifedrop.services.entity.BookingMessage;
import com.lifedrop.services.entity.ServiceProvider;
import com.lifedrop.services.enums.BookingStatus;
import com.lifedrop.services.repository.BookingMessageRepository;
import com.lifedrop.services.repository.BookingRepository;
import com.lifedrop.services.repository.ServiceProviderRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;

/**
 * In-app chat for one booking. Only the customer and the provider can read or write; writing is allowed
 * while the booking is ACCEPTED (job in progress), reading also after COMPLETED. Clients poll with {@code after}.
 */
@Service
public class BookingChatService {

    public static final int MAX_LENGTH = 1000;
    private static final int MAX_PER_MINUTE = 20;
    private static final Set<BookingStatus> READABLE = EnumSet.of(BookingStatus.ACCEPTED, BookingStatus.COMPLETED);

    public record MessageDto(Long id, Long senderId, boolean mine, String text, LocalDateTime createdAt) {
    }

    private final BookingMessageRepository messageRepository;
    private final BookingRepository bookingRepository;
    private final ServiceProviderRepository providerRepository;
    private final ServiceNotifier notifier;

    public BookingChatService(BookingMessageRepository messageRepository,
                              BookingRepository bookingRepository,
                              ServiceProviderRepository providerRepository,
                              ServiceNotifier notifier) {
        this.messageRepository = messageRepository;
        this.bookingRepository = bookingRepository;
        this.providerRepository = providerRepository;
        this.notifier = notifier;
    }

    @Transactional(readOnly = true)
    public List<MessageDto> list(Long userId, Long bookingId, Long afterId) {
        Booking b = booking(bookingId);
        requireParty(b, userId);
        if (!READABLE.contains(b.getStatus())) {
            throw new BadRequestException("Chat opens after the provider accepts the booking");
        }
        return messageRepository.findByBookingIdAndIdGreaterThanOrderByIdAsc(bookingId, afterId == null ? 0L : afterId)
                .stream().map(m -> toDto(m, userId)).toList();
    }

    @Transactional
    public MessageDto send(Long userId, Long bookingId, String rawText) {
        Booking b = booking(bookingId);
        ServiceProvider p = requireParty(b, userId);
        if (b.getStatus() != BookingStatus.ACCEPTED) {
            throw new BadRequestException(b.getStatus() == BookingStatus.COMPLETED
                    ? "This job is completed; the chat is read-only"
                    : "Chat opens after the provider accepts the booking");
        }
        String text = rawText == null ? "" : rawText.strip();
        if (text.isEmpty()) {
            throw new BadRequestException("Message cannot be empty");
        }
        if (text.length() > MAX_LENGTH) {
            throw new BadRequestException("Message is too long (max " + MAX_LENGTH + " characters)");
        }
        long recent = messageRepository.countByBookingIdAndSenderIdAndCreatedAtAfter(
                bookingId, userId, LocalDateTime.now().minusMinutes(1));
        if (recent >= MAX_PER_MINUTE) {
            throw new RateLimitException("You are sending messages too fast. Please wait a moment.");
        }
        BookingMessage saved = messageRepository.save(BookingMessage.builder()
                .bookingId(bookingId).senderId(userId).text(text).build());

        boolean fromCustomer = b.getCustomerId().equals(userId);
        Long recipient = fromCustomer ? p.getUserId() : b.getCustomerId();
        String title = fromCustomer ? "New message from your customer" : "New message from " + p.getDisplayName();
        notifier.notify(recipient, "BOOKING_MESSAGE", title,
                text.length() > 80 ? text.substring(0, 77) + "..." : text, bookingId);
        return toDto(saved, userId);
    }

    private Booking booking(Long id) {
        return bookingRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Booking not found"));
    }

    private ServiceProvider requireParty(Booking b, Long userId) {
        ServiceProvider p = providerRepository.findById(b.getProviderId())
                .orElseThrow(() -> new ResourceNotFoundException("Provider not found"));
        if (!b.getCustomerId().equals(userId) && !p.getUserId().equals(userId)) {
            throw new ForbiddenException("You are not part of this booking");
        }
        return p;
    }

    private static MessageDto toDto(BookingMessage m, Long viewerId) {
        return new MessageDto(m.getId(), m.getSenderId(), m.getSenderId().equals(viewerId), m.getText(), m.getCreatedAt());
    }
}
