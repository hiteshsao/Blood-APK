package com.lifedrop.scheduler;

import com.lifedrop.entity.User;
import com.lifedrop.repository.UserRepository;
import com.lifedrop.services.service.ServiceNotifier;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

/**
 * Every morning (10:00 IST) tells donors whose 90-day gap ends today that they can donate again
 * (in-app notification + push). Runs once per day, so each donor gets the reminder exactly once.
 */
@Slf4j
@Component
public class DonorReminderScheduler {

    public static final int GAP_DAYS = 90;
    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");

    private final UserRepository userRepository;
    private final ServiceNotifier notifier;

    public DonorReminderScheduler(UserRepository userRepository, ServiceNotifier notifier) {
        this.userRepository = userRepository;
        this.notifier = notifier;
    }

    @Scheduled(cron = "0 0 10 * * *", zone = "Asia/Kolkata")
    public void remindEligibleDonors() {
        try {
            int n = remindFor(LocalDate.now(IST));
            if (n > 0) {
                log.info("Sent 'eligible to donate again' reminders to {} donor(s)", n);
            }
        } catch (Exception ex) {
            log.warn("Donor reminder job failed: {}", ex.getMessage());
        }
    }

    /** Visible for tests: reminds donors who last donated exactly {@value #GAP_DAYS} days before {@code today}. */
    public int remindFor(LocalDate today) {
        List<User> donors = userRepository.findByDonorEnabledTrueAndActiveTrueAndLastDonatedDate(today.minusDays(GAP_DAYS));
        for (User d : donors) {
            notifier.notify(d.getId(), "DONOR_ELIGIBLE", "You can donate blood again",
                    "It has been " + GAP_DAYS + " days since your last donation. Turn on availability and save a life today.",
                    null);
        }
        return donors.size();
    }
}
