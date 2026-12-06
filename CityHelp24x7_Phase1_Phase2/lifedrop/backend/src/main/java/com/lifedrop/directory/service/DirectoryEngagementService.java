package com.lifedrop.directory.service;

import com.lifedrop.directory.entity.DirectoryCategory;
import com.lifedrop.directory.entity.DirectoryListing;
import com.lifedrop.directory.entity.EnquiryLead;
import com.lifedrop.directory.entity.ListingEnquiry;
import com.lifedrop.directory.entity.ListingFavorite;
import com.lifedrop.directory.entity.ListingReview;
import com.lifedrop.directory.repository.DirectoryListingRepository;
import com.lifedrop.directory.repository.EnquiryLeadRepository;
import com.lifedrop.directory.repository.ListingEnquiryRepository;
import com.lifedrop.directory.repository.ListingFavoriteRepository;
import com.lifedrop.directory.repository.ListingReviewRepository;
import com.lifedrop.directory.service.DirectoryService.ListingDto;
import com.lifedrop.dto.PageResponse;
import com.lifedrop.entity.City;
import com.lifedrop.entity.User;
import com.lifedrop.exception.BadRequestException;
import com.lifedrop.exception.RateLimitException;
import com.lifedrop.exception.ResourceNotFoundException;
import com.lifedrop.repository.UserRepository;
import com.lifedrop.services.service.ServiceNotifier;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * What users do with directory listings beyond looking: star ratings and reviews, saving favourites,
 * and "get best price" enquiries that reach business owners as leads.
 */
@Service
public class DirectoryEngagementService {

    /** Enquiries one user may send in 24 hours (each can reach several businesses). */
    static final int MAX_ENQUIRIES_PER_DAY = 10;
    /** Businesses one category enquiry reaches at most. */
    static final int MAX_LEADS_PER_ENQUIRY = 15;

    public record ReviewRequest(
            @Min(value = 1, message = "Give 1 to 5 stars") @Max(value = 5, message = "Give 1 to 5 stars") int rating,
            @Size(max = 500, message = "Review is too long (max 500 characters)") String comment) {
    }

    public record ReviewDto(Long id, String userName, int rating, String comment, LocalDateTime createdAt,
                            LocalDateTime updatedAt, boolean mine) {
    }

    /** Rating summary plus one page of reviews, newest first. */
    public record ReviewsDto(Double average, long count, Map<Integer, Long> breakdown, ReviewDto myReview,
                             PageResponse<ReviewDto> reviews) {
    }

    /** The signed-in user's relation to a listing. */
    public record ListingMeDto(boolean favorite, boolean owner, ReviewDto myReview) {
    }

    public record EnquiryRequest(
            Long listingId,
            Long categoryId,
            @NotBlank(message = "Write what you need") @Size(max = 500, message = "Message is too long (max 500 characters)") String message,
            @Size(max = 80, message = "Area name is too long") String mohalla) {
    }

    public record EnquiryDto(Long id, Long listingId, String listingName, Long categoryId, String categoryName,
                             String mohalla, String message, long sentTo, LocalDateTime createdAt) {
    }

    private final DirectoryListingRepository listingRepository;
    private final ListingReviewRepository reviewRepository;
    private final ListingFavoriteRepository favoriteRepository;
    private final ListingEnquiryRepository enquiryRepository;
    private final EnquiryLeadRepository leadRepository;
    private final DirectoryService directoryService;
    private final UserRepository userRepository;
    private final ServiceNotifier notifier;

    public DirectoryEngagementService(DirectoryListingRepository listingRepository,
                                      ListingReviewRepository reviewRepository,
                                      ListingFavoriteRepository favoriteRepository,
                                      ListingEnquiryRepository enquiryRepository,
                                      EnquiryLeadRepository leadRepository,
                                      DirectoryService directoryService,
                                      UserRepository userRepository,
                                      ServiceNotifier notifier) {
        this.listingRepository = listingRepository;
        this.reviewRepository = reviewRepository;
        this.favoriteRepository = favoriteRepository;
        this.enquiryRepository = enquiryRepository;
        this.leadRepository = leadRepository;
        this.directoryService = directoryService;
        this.userRepository = userRepository;
        this.notifier = notifier;
    }

    // ------------------------------------------------------------------ reviews

    @Transactional(readOnly = true)
    public ReviewsDto reviews(Long listingId, Long viewerId, int page, int size) {
        visible(listingId);
        Double avg = null;
        long count = 0;
        List<Object[]> sum = reviewRepository.summary(listingId);
        if (!sum.isEmpty() && sum.get(0)[1] != null) {
            count = (Long) sum.get(0)[1];
            avg = sum.get(0)[0] == null ? null : Math.round(((Number) sum.get(0)[0]).doubleValue() * 10.0) / 10.0;
        }
        Map<Integer, Long> breakdown = new LinkedHashMap<>();
        for (int i = 5; i >= 1; i--) {
            breakdown.put(i, 0L);
        }
        for (Object[] row : reviewRepository.breakdown(listingId)) {
            breakdown.put(((Number) row[0]).intValue(), (Long) row[1]);
        }
        ReviewDto mine = viewerId == null ? null
                : reviewRepository.findByListingIdAndUserId(listingId, viewerId).map(r -> toDto(r, viewerId)).orElse(null);
        PageResponse<ReviewDto> pageDto = PageResponse.from(reviewRepository.findByListingIdAndHiddenFalse(listingId,
                        PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 50), Sort.by(Sort.Order.desc("createdAt"))))
                .map(r -> toDto(r, viewerId)));
        return new ReviewsDto(avg, count, breakdown, mine, pageDto);
    }

    /** Adds or replaces the user's review, then refreshes the listing's rating. Owners cannot rate their own business. */
    @Transactional
    public ReviewDto saveReview(Long userId, Long listingId, ReviewRequest req) {
        DirectoryListing l = visible(listingId);
        if (userId.equals(l.getOwnerId())) {
            throw new BadRequestException("You cannot review your own business");
        }
        User u = userRepository.findById(userId).orElseThrow(() -> new ResourceNotFoundException("User not found"));
        ListingReview r = reviewRepository.findByListingIdAndUserId(listingId, userId)
                .orElseGet(() -> ListingReview.builder().listingId(listingId).userId(userId).build());
        r.setRating(req.rating());
        r.setComment(DirectoryService.blankToNull(req.comment()));
        r.setUserName(shortName(u.getName()));
        r = reviewRepository.save(r);
        refreshRating(l);
        if (l.getOwnerId() != null) {
            notifier.notify(l.getOwnerId(), "DIRECTORY_REVIEW", "New review ⭐ " + req.rating(),
                    shortName(u.getName()) + " rated " + l.getName() + " " + req.rating() + "/5.", l.getId());
        }
        return toDto(r, userId);
    }

    @Transactional
    public void deleteReview(Long userId, Long listingId) {
        DirectoryListing l = visible(listingId);
        reviewRepository.findByListingIdAndUserId(listingId, userId).ifPresent(reviewRepository::delete);
        reviewRepository.flush();
        refreshRating(l);
    }

    private void refreshRating(DirectoryListing l) {
        List<Object[]> sum = reviewRepository.summary(l.getId());
        long count = sum.isEmpty() || sum.get(0)[1] == null ? 0 : (Long) sum.get(0)[1];
        Double avg = count == 0 || sum.get(0)[0] == null ? null : ((Number) sum.get(0)[0]).doubleValue();
        l.setRatingAvg(avg);
        l.setRatingCount((int) count);
        listingRepository.save(l);
    }

    // ------------------------------------------------------------------ favourites

    @Transactional
    public boolean setFavorite(Long userId, Long listingId, boolean favorite) {
        visible(listingId);
        var existing = favoriteRepository.findByUserIdAndListingId(userId, listingId);
        if (favorite && existing.isEmpty()) {
            favoriteRepository.save(ListingFavorite.builder().userId(userId).listingId(listingId).build());
        } else if (!favorite) {
            existing.ifPresent(favoriteRepository::delete);
        }
        return favorite;
    }

    @Transactional(readOnly = true)
    public List<ListingDto> favorites(Long userId) {
        directoryService.requireEnabled();
        List<ListingDto> out = new ArrayList<>();
        for (ListingFavorite f : favoriteRepository.findByUserIdOrderByCreatedAtDesc(userId)) {
            listingRepository.findById(f.getListingId())
                    .filter(l -> Boolean.TRUE.equals(l.getActive()))
                    .ifPresent(l -> out.add(directoryService.toDto(l)));
        }
        return out;
    }

    @Transactional(readOnly = true)
    public ListingMeDto me(Long userId, Long listingId) {
        DirectoryListing l = visible(listingId);
        return new ListingMeDto(favoriteRepository.existsByUserIdAndListingId(userId, listingId),
                userId.equals(l.getOwnerId()),
                reviewRepository.findByListingIdAndUserId(listingId, userId).map(r -> toDto(r, userId)).orElse(null));
    }

    // ------------------------------------------------------------------ enquiries

    /**
     * "Get best price". To one business (listingId) or to the owner-managed businesses of a category.
     * The user's name and account phone go to each business so it can call back.
     */
    @Transactional
    public EnquiryDto enquire(Long userId, EnquiryRequest req) {
        directoryService.requireEnabled();
        if (req.listingId() == null && req.categoryId() == null) {
            throw new BadRequestException("Choose a business or a category");
        }
        if (enquiryRepository.countByUserIdAndCreatedAtAfter(userId, LocalDateTime.now().minusHours(24)) >= MAX_ENQUIRIES_PER_DAY) {
            throw new RateLimitException("You have sent many enquiries today. Please try again tomorrow.");
        }
        User u = userRepository.findById(userId).orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (u.getPhone() == null || u.getPhone().isBlank()) {
            throw new BadRequestException("Add your phone number in Profile so businesses can call you back");
        }

        List<DirectoryListing> targets;
        Long categoryId = req.categoryId();
        if (req.listingId() != null) {
            DirectoryListing l = visible(req.listingId());
            if (l.getOwnerId() == null) {
                throw new BadRequestException("This business does not take enquiries in the app yet. Please call them directly.");
            }
            if (userId.equals(l.getOwnerId())) {
                throw new BadRequestException("This is your own business");
            }
            targets = List.of(l);
            categoryId = l.getCategoryId();
        } else {
            DirectoryCategory cat = directoryService.category(categoryId);
            City city = directoryService.resolveCity(null);
            targets = listingRepository.findByCityIdAndCategoryIdAndOwnerIdIsNotNullAndActiveTrue(city.getId(), cat.getId())
                    .stream()
                    .filter(l -> !userId.equals(l.getOwnerId()))
                    .sorted((a, b) -> Boolean.compare(Boolean.TRUE.equals(b.getFeatured()), Boolean.TRUE.equals(a.getFeatured())))
                    .limit(MAX_LEADS_PER_ENQUIRY)
                    .toList();
            if (targets.isEmpty()) {
                throw new BadRequestException("No business in this category takes enquiries in the app yet. Please call them from the list.");
            }
        }

        City city = directoryService.resolveCity(null);
        ListingEnquiry e = enquiryRepository.save(ListingEnquiry.builder()
                .userId(userId).userName(shortName(u.getName())).userPhone(u.getPhone())
                .categoryId(categoryId).listingId(req.listingId())
                .mohalla(directoryService.normaliseMohalla(city.getId(), req.mohalla()))
                .message(req.message().trim()).build());
        for (DirectoryListing l : targets) {
            leadRepository.save(EnquiryLead.builder().enquiryId(e.getId()).listingId(l.getId()).build());
            notifier.notify(l.getOwnerId(), "DIRECTORY_LEAD", "New enquiry 📩",
                    shortName(u.getName()) + ": " + preview(e.getMessage()), l.getId());
        }
        return toDto(e, targets.size());
    }

    @Transactional(readOnly = true)
    public List<EnquiryDto> myEnquiries(Long userId) {
        List<EnquiryDto> out = new ArrayList<>();
        for (ListingEnquiry e : enquiryRepository.findTop30ByUserIdOrderByCreatedAtDesc(userId)) {
            out.add(toDto(e, leadRepository.countByEnquiryId(e.getId())));
        }
        return out;
    }

    // ------------------------------------------------------------------ helpers

    private DirectoryListing visible(Long listingId) {
        directoryService.requireEnabled();
        return listingRepository.findById(listingId)
                .filter(l -> Boolean.TRUE.equals(l.getActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Listing not found"));
    }

    private EnquiryDto toDto(ListingEnquiry e, long sentTo) {
        String listingName = e.getListingId() == null ? null
                : listingRepository.findById(e.getListingId()).map(DirectoryListing::getName).orElse(null);
        String catName = null;
        if (e.getCategoryId() != null) {
            try {
                catName = directoryService.category(e.getCategoryId()).getName();
            } catch (BadRequestException ignored) {
                // category removed later
            }
        }
        return new EnquiryDto(e.getId(), e.getListingId(), listingName, e.getCategoryId(), catName, e.getMohalla(),
                e.getMessage(), sentTo, e.getCreatedAt());
    }

    private static ReviewDto toDto(ListingReview r, Long viewerId) {
        return new ReviewDto(r.getId(), r.getUserName() == null ? "User" : r.getUserName(), r.getRating(), r.getComment(),
                r.getCreatedAt(), r.getUpdatedAt(), viewerId != null && viewerId.equals(r.getUserId()));
    }

    /** "Ravi Kumar Sahu" -> "Ravi K." so reviews do not show full names. */
    static String shortName(String name) {
        if (name == null || name.isBlank()) {
            return "User";
        }
        String[] parts = name.trim().split("\\s+");
        return parts.length == 1 ? parts[0] : parts[0] + " " + Character.toUpperCase(parts[1].charAt(0)) + ".";
    }

    private static String preview(String s) {
        return s.length() <= 80 ? s : s.substring(0, 77) + "...";
    }
}
