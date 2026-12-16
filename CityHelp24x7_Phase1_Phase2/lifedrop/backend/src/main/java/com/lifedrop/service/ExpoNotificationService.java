package com.lifedrop.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.lifedrop.dto.ExpoPushMessageDto;
import com.lifedrop.dto.NotificationResponseDto;
import com.lifedrop.entity.BloodRequest;
import com.lifedrop.entity.Notification;
import com.lifedrop.entity.User;
import com.lifedrop.enums.Urgency;
import com.lifedrop.exception.ForbiddenException;
import com.lifedrop.exception.ResourceNotFoundException;
import com.lifedrop.repository.NotificationRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import com.fasterxml.jackson.databind.JsonNode;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Real notification service implementing Expo Push API and persistent in-app notifications.
 * - Always saves an in-app Notification row for target users.
 * - Dispatches Expo push notifications via RestClient when user has a pushToken.
 * - Never fails the main operation if a push notification error occurs.
 */
@Slf4j
@Service
public class ExpoNotificationService implements NotificationService {

    public static final String EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

    private final NotificationRepository notificationRepository;
    private final RestClient restClient;
    private final ObjectMapper objectMapper;
    private final String expoPushEndpoint;

    /** Expo accepts up to 100 messages per request. */
    static final int BATCH_SIZE = 100;
    /** SOS pushes are useless after 6 hours. */
    static final int SOS_TTL_SECONDS = 6 * 60 * 60;

    /** Pushes go out on this thread after the database commit, so a slow push never slows the request. */
    private final ExecutorService pushExecutor = Executors.newFixedThreadPool(2, r -> {
        Thread t = new Thread(r, "expo-push");
        t.setDaemon(true);
        return t;
    });

    /** Optional: clears push tokens Expo reports as dead (app uninstalled). */
    private com.lifedrop.repository.UserRepository userRepository;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    public void setUserRepository(com.lifedrop.repository.UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public ExpoNotificationService(
            NotificationRepository notificationRepository,
            RestClient restClient,
            ObjectMapper objectMapper,
            @Value("${expo.push.url:" + EXPO_PUSH_URL + "}") String expoPushEndpoint
    ) {
        this.notificationRepository = notificationRepository;
        this.restClient = restClient;
        this.objectMapper = objectMapper;
        this.expoPushEndpoint = expoPushEndpoint;
    }

    // ==========================================
    // NOTIFICATION DISPATCH METHODS
    // ==========================================

    @Override
    @Transactional
    public void notifyDonorsOfNewRequest(BloodRequest request, List<User> donors) {
        if (donors == null || donors.isEmpty()) {
            log.info("No nearby compatible donors found to notify for request #{}", request.getId());
            return;
        }

        String bloodGroupLabel = request.getBloodGroup() != null ? request.getBloodGroup().getLabel() : "";
        String what = request.getRequestType() == com.lifedrop.enums.RequestType.PLATELETS ? "platelets" : "blood";
        boolean sos = request.getUrgency() == Urgency.URGENT;
        String title = String.format("%s%s %s needed near you", sos ? "SOS: " : "", bloodGroupLabel, what);
        String place = request.getMohalla() != null ? request.getMohalla() : (request.getCity() != null ? request.getCity() : "your area");
        if (request.getHospital() != null) {
            place = request.getHospital() + ", " + place;
        }
        String body = String.format("A patient at %s needs %d unit(s) of %s %s. Tap to help.",
                place, request.getUnitsNeeded(), bloodGroupLabel, what);
        boolean isUrgent = request.getUrgency() == Urgency.URGENT;

        log.info("📢 [NOTIFICATION] Dispatching new blood request alert #{} ({}) to {} nearby donor(s)",
                request.getId(), bloodGroupLabel, donors.size());

        List<Notification> inAppList = new ArrayList<>();
        for (User donor : donors) {
            inAppList.add(Notification.builder()
                    .user(donor)
                    .title(title)
                    .body(body)
                    .type("NEW_REQUEST")
                    .relatedRequestId(request.getId())
                    .read(false)
                    .build());
        }
        notificationRepository.saveAll(inAppList);

        // One batched push for every donor with a token (SOS: high priority, urgent channel, 6h TTL)
        Map<String, Object> data = requestData(request, "NEW_REQUEST");
        List<ExpoPushMessageDto> messages = new ArrayList<>();
        for (User donor : donors) {
            if (hasPushToken(donor)) {
                messages.add(ExpoPushMessageDto.builder()
                        .to(donor.getPushToken().trim())
                        .title(title)
                        .body(body)
                        .sound("default")
                        .data(data)
                        .priority(isUrgent ? "high" : "default")
                        .channelId(isUrgent ? "urgent" : null)
                        .ttl(isUrgent ? SOS_TTL_SECONDS : null)
                        .build());
            }
        }
        afterCommit(() -> sendBatch(messages));
    }

    @Override
    @Transactional
    public void notifyEveryoneOfSos(BloodRequest request, List<User> people) {
        if (people == null || people.isEmpty()) {
            return;
        }
        String bloodGroupLabel = request.getBloodGroup() != null ? request.getBloodGroup().getLabel() : "";
        String what = request.getRequestType() == com.lifedrop.enums.RequestType.PLATELETS ? "platelets" : "blood";
        String place = request.getMohalla() != null ? request.getMohalla() : (request.getCity() != null ? request.getCity() : "your city");
        if (request.getHospital() != null) {
            place = request.getHospital() + ", " + place;
        }
        String title = String.format("SOS: %s %s needed urgently", bloodGroupLabel, what);
        String body = String.format("Emergency at %s. If you can donate %s %s or know someone who can, please help now.",
                place, bloodGroupLabel, what);

        log.info("📢 [NOTIFICATION] Admin SOS #{} sent to everyone: {} people", request.getId(), people.size());

        List<Notification> inAppList = new ArrayList<>();
        List<ExpoPushMessageDto> messages = new ArrayList<>();
        Map<String, Object> data = requestData(request, "BROADCAST");
        for (User person : people) {
            inAppList.add(Notification.builder()
                    .user(person)
                    .title(title)
                    .body(body)
                    .type("BROADCAST")
                    .relatedRequestId(request.getId())
                    .read(false)
                    .build());
            if (hasPushToken(person)) {
                messages.add(ExpoPushMessageDto.builder()
                        .to(person.getPushToken().trim())
                        .title(title)
                        .body(body)
                        .sound("default")
                        .data(data)
                        .priority("high")
                        .channelId("urgent")
                        .ttl(SOS_TTL_SECONDS)
                        .build());
            }
        }
        notificationRepository.saveAll(inAppList);
        afterCommit(() -> sendBatch(messages));
    }

    @Override
    @Transactional
    public void notifyRecipientDonorAccepted(BloodRequest request, User donor) {
        User recipient = request.getRecipient();
        String bloodGroupLabel = request.getBloodGroup() != null ? request.getBloodGroup().getLabel() : "";
        String title = "A donor accepted your request";
        String body = String.format("%s has accepted your request for %s %s. Tap to call them.",
                donor.getName(), bloodGroupLabel,
                request.getRequestType() == com.lifedrop.enums.RequestType.PLATELETS ? "platelets" : "blood");
        boolean isUrgent = request.getUrgency() == Urgency.URGENT;

        // In-app notification
        Notification inApp = Notification.builder()
                .user(recipient)
                .title(title)
                .body(body)
                .type("REQUEST_ACCEPTED")
                .relatedRequestId(request.getId())
                .read(false)
                .build();
        notificationRepository.save(inApp);

        // Push notification
        if (hasPushToken(recipient)) {
            sendPushNotification(
                    recipient.getPushToken(),
                    title,
                    body,
                    request.getId(),
                    "REQUEST_ACCEPTED",
                    isUrgent
            );
        }
    }

    @Override
    @Transactional
    public void notifyRequestCancelled(BloodRequest request, List<User> pendingDonors) {
        if (pendingDonors == null || pendingDonors.isEmpty()) {
            return;
        }

        String bloodGroupLabel = request.getBloodGroup() != null ? request.getBloodGroup().getLabel() : "";
        String body = String.format("The request for %s blood in %s has been cancelled by the recipient.",
                bloodGroupLabel,
                request.getCity() != null ? request.getCity() : "your area");
        sendRequestClosed(request, pendingDonors, "Blood request cancelled", body);
    }

    @Override
    @Transactional
    public void notifyRequestNoLongerNeeded(BloodRequest request, List<User> pendingDonors, String reason) {
        if (pendingDonors == null || pendingDonors.isEmpty()) {
            return;
        }
        String bloodGroupLabel = request.getBloodGroup() != null ? request.getBloodGroup().getLabel() : "";
        String body = String.format("The request for %s blood in %s is no longer needed: %s. Thank you for being ready to help.",
                bloodGroupLabel,
                request.getCity() != null ? request.getCity() : "your area",
                reason);
        sendRequestClosed(request, pendingDonors, "Blood no longer needed", body);
    }

    @Override
    @Transactional
    public void closeBroadcastsFor(Long requestId) {
        if (requestId != null) {
            notificationRepository.markBroadcastsReadForRequest(requestId);
        }
    }

    private void sendRequestClosed(BloodRequest request, List<User> pendingDonors, String title, String body) {
        List<Notification> inAppList = new ArrayList<>();
        for (User donor : pendingDonors) {
            inAppList.add(Notification.builder()
                    .user(donor)
                    .title(title)
                    .body(body)
                    .type("REQUEST_CANCELLED")
                    .relatedRequestId(request.getId())
                    .read(false)
                    .build());
        }
        notificationRepository.saveAll(inAppList);

        for (User donor : pendingDonors) {
            if (hasPushToken(donor)) {
                sendPushNotification(
                        donor.getPushToken(),
                        title,
                        body,
                        request.getId(),
                        "REQUEST_CANCELLED",
                        false
                );
            }
        }
    }

    @Override
    @Transactional
    public void notifyRequestCompleted(BloodRequest request, User donor) {
        if (donor == null) {
            return;
        }

        String title = "Thank you for saving a life";
        String body = String.format("Your blood donation for request #%d has been confirmed as completed. Thank you for your generosity!",
                request.getId());

        Notification inApp = Notification.builder()
                .user(donor)
                .title(title)
                .body(body)
                .type("REQUEST_COMPLETED")
                .relatedRequestId(request.getId())
                .read(false)
                .build();
        notificationRepository.save(inApp);

        if (hasPushToken(donor)) {
            sendPushNotification(
                    donor.getPushToken(),
                    title,
                    body,
                    request.getId(),
                    "REQUEST_COMPLETED",
                    false
            );
        }
    }

    // ==========================================
    // IN-APP NOTIFICATION QUERY & READ METHODS
    // ==========================================

    @Override
    @Transactional(readOnly = true)
    public Page<NotificationResponseDto> getUserNotifications(Long userId, Pageable pageable) {
        Page<Notification> page = notificationRepository.findByUserIdOrderByCreatedAtDesc(userId, pageable);
        return page.map(NotificationResponseDto::fromEntity);
    }

    @Override
    @Transactional(readOnly = true)
    public long getUnreadCount(Long userId) {
        return notificationRepository.countByUserIdAndReadFalse(userId);
    }

    @Override
    @Transactional
    public NotificationResponseDto markAsRead(Long userId, Long notificationId) {
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found with ID: " + notificationId));

        if (!notification.getUser().getId().equals(userId)) {
            throw new ForbiddenException("You cannot access another user's notifications");
        }

        notification.setRead(true);
        notification = notificationRepository.save(notification);
        return NotificationResponseDto.fromEntity(notification);
    }

    @Override
    @Transactional
    public int markAllAsRead(Long userId) {
        return notificationRepository.markAllAsReadForUser(userId);
    }

    // ==========================================
    // EXPO PUSH DISPATCH HELPER
    // ==========================================

    /**
     * Dispatches push notification to Expo Push API.
     * Safely catches any error so the main database transaction never fails.
     */
    public void sendPushNotification(
            String pushToken,
            String title,
            String body,
            Long requestId,
            String type,
            boolean isUrgent
    ) {
        try {
            Map<String, Object> data = new HashMap<>();
            if (requestId != null) {
                data.put("requestId", requestId);
            }
            if (type != null) {
                data.put("type", type);
            }

            ExpoPushMessageDto message = ExpoPushMessageDto.builder()
                    .to(pushToken.trim())
                    .title(title)
                    .body(body)
                    .sound("default")
                    .data(data)
                    .priority(isUrgent ? "high" : "default")
                    .channelId(isUrgent ? "urgent" : null)
                    .build();

            // Log outgoing payload as required by acceptance criteria
            String payloadJson = objectMapper.writeValueAsString(message);
            log.info("📢 [EXPO PUSH] Sending outgoing payload to [{}]: {}", pushToken, payloadJson);

            restClient.post()
                    .uri(expoPushEndpoint)
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.APPLICATION_JSON)
                    .body(message)
                    .retrieve()
                    .toBodilessEntity();

            log.info("✅ [EXPO PUSH] Push notification successfully delivered to [{}]", pushToken);
        } catch (Exception ex) {
            log.error("⚠️ [EXPO PUSH] Failed to send push notification to token '{}': {}", pushToken, ex.getMessage());
            // Intentionally suppress: Never fail the main request because of a push error
        }
    }

    /** Popup details for the app: SOS screen can render without another API call. */
    private Map<String, Object> requestData(BloodRequest request, String type) {
        Map<String, Object> data = new HashMap<>();
        data.put("requestId", request.getId());
        data.put("type", type);
        data.put("urgency", request.getUrgency() != null ? request.getUrgency().name() : "NORMAL");
        if (request.getBloodGroup() != null) {
            data.put("bloodGroup", request.getBloodGroup().getLabel());
        }
        data.put("requestType", request.getRequestType() != null ? request.getRequestType().name() : "BLOOD");
        if (request.getUnitsNeeded() != null) {
            data.put("units", request.getUnitsNeeded());
        }
        if (request.getMohalla() != null) {
            data.put("mohalla", request.getMohalla());
        }
        if (request.getHospital() != null) {
            data.put("hospital", request.getHospital());
        }
        return data;
    }

    /** Runs the task after the surrounding transaction commits (in the background), or right away without one. */
    private void afterCommit(Runnable task) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    pushExecutor.submit(task);
                }
            });
        } else {
            task.run();
        }
    }

    /** Sends messages in chunks of 100 and clears tokens Expo reports as DeviceNotRegistered. Never throws. */
    public void sendBatch(List<ExpoPushMessageDto> messages) {
        for (int from = 0; from < messages.size(); from += BATCH_SIZE) {
            List<ExpoPushMessageDto> chunk = messages.subList(from, Math.min(messages.size(), from + BATCH_SIZE));
            try {
                String response = restClient.post()
                        .uri(expoPushEndpoint)
                        .contentType(MediaType.APPLICATION_JSON)
                        .accept(MediaType.APPLICATION_JSON)
                        .body(chunk)
                        .retrieve()
                        .body(String.class);
                log.info("✅ [EXPO PUSH] Batch of {} sent", chunk.size());
                clearDeadTokens(chunk, response);
            } catch (Exception ex) {
                log.error("⚠️ [EXPO PUSH] Batch of {} failed: {}", chunk.size(), ex.getMessage());
            }
        }
    }

    private void clearDeadTokens(List<ExpoPushMessageDto> chunk, String response) {
        if (userRepository == null || response == null) {
            return;
        }
        try {
            JsonNode tickets = objectMapper.readTree(response).path("data");
            if (!tickets.isArray()) {
                return;
            }
            for (int k = 0; k < tickets.size() && k < chunk.size(); k++) {
                JsonNode t = tickets.get(k);
                if ("error".equals(t.path("status").asText())
                        && "DeviceNotRegistered".equals(t.path("details").path("error").asText())) {
                    int n = userRepository.clearPushToken(chunk.get(k).getTo());
                    log.info("[EXPO PUSH] Cleared {} dead push token(s)", n);
                }
            }
        } catch (Exception ex) {
            log.debug("[EXPO PUSH] Could not read tickets: {}", ex.getMessage());
        }
    }

    private boolean hasPushToken(User user) {
        return user != null && user.getPushToken() != null && !user.getPushToken().trim().isEmpty();
    }
}
