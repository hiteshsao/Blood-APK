package com.lifedrop.directory.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.lifedrop.directory.entity.BusinessSubmission;
import com.lifedrop.directory.entity.BusinessSubmission.Status;
import com.lifedrop.directory.entity.BusinessSubmission.Type;
import com.lifedrop.directory.entity.DirectoryCategory;
import com.lifedrop.directory.entity.DirectoryListing;
import com.lifedrop.directory.entity.ListingDailyStat;
import com.lifedrop.directory.repository.BusinessSubmissionRepository;
import com.lifedrop.directory.repository.DirectoryListingRepository;
import com.lifedrop.directory.repository.ListingDailyStatRepository;
import com.lifedrop.directory.service.DirectoryService.ListingDto;
import com.lifedrop.entity.City;
import com.lifedrop.entity.User;
import com.lifedrop.enums.Role;
import com.lifedrop.exception.BadRequestException;
import com.lifedrop.exception.ConflictException;
import com.lifedrop.exception.ResourceNotFoundException;
import com.lifedrop.media.MediaService;
import com.lifedrop.repository.UserRepository;
import com.lifedrop.services.service.ServiceNotifier;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * "Launch your business": an owner sends their business (or a change, or a claim on an imported listing)
 * for approval. The business appears in the directory and the owner's Business Dashboard opens only after an
 * admin approves it.
 */
@Slf4j
@Service
public class BusinessService {

    public record BusinessRequest(
            @NotNull(message = "Choose a category") Long categoryId,
            @NotBlank(message = "Business name is required") @Size(max = 150, message = "Business name is too long") String name,
            @NotBlank(message = "Choose your mohalla / area") @Size(max = 80, message = "Area name is too long") String mohalla,
            @NotBlank(message = "Address is required") @Size(max = 255, message = "Address is too long") String address,
            @NotBlank(message = "Phone number is required") @Size(max = 120, message = "Phone list is too long") String phones,
            @Size(max = 20, message = "WhatsApp number is too long") String whatsapp,
            @Size(max = 1500, message = "Description is too long (max 1500 characters)") String description,
            @Size(max = 120, message = "Timing text is too long") String hours,
            @NotBlank(message = "Upload your business logo or shop photo") String logoId,
            @NotNull(message = "Add at least one photo") @Size(min = 1, max = 5, message = "Add 1 to 5 photos") List<String> photoIds,
            @DecimalMin(value = "-90.0") @DecimalMax(value = "90.0") Double latitude,
            @DecimalMin(value = "-180.0") @DecimalMax(value = "180.0") Double longitude
    ) {
    }

    public record SubmissionDto(Long id, String type, String status, String rejectReason, Long listingId,
                                LocalDateTime createdAt, LocalDateTime decidedAt, BusinessRequest details,
                                String categoryName, String logoUrl, List<String> photoUrls) {
    }

    public record StatsDto(long views, long calls, long whatsapps, long shares, List<DayStat> days) {
    }

    public record DayStat(LocalDate day, int views, int calls, int whatsapps, int shares) {
    }

    /** What the owner sees in "My business". dashboardOpen is true only once a listing is approved. */
    public record MyBusinessDto(boolean dashboardOpen, ListingDto listing, SubmissionDto latestSubmission, StatsDto stats,
                                long newLeads, long leads30Days) {
    }

    /** One customer enquiry for the owner's business. direct = sent to this business only (not the whole category). */
    public record LeadDto(Long id, String customerName, String customerPhone, String message, String mohalla,
                          String categoryName, boolean direct, boolean seen, LocalDateTime createdAt) {
    }

    public record LinksRequest(
            @Size(max = 20, message = "WhatsApp number is too long") String whatsapp,
            @Size(max = 120, message = "Instagram link is too long") String instagram,
            @Size(max = 200, message = "Website link is too long") String website) {
    }

    public record OfferRequest(@Size(max = 120, message = "Offer is too long (max 120 characters)") String offer) {
    }

    public record OwnerDto(Long id, String name, String email, String phone, LocalDateTime joinedAt) {
    }

    /** One approval item for the admin, with the owner and (for edits / claims) the current live listing. */
    public record AdminSubmissionDto(SubmissionDto submission, OwnerDto owner, ListingDto currentListing) {
    }

    public record DecisionRequest(@Size(max = 300, message = "Reason is too long") String reason) {
    }

    private final BusinessSubmissionRepository submissionRepository;
    private final DirectoryListingRepository listingRepository;
    private final ListingDailyStatRepository statRepository;
    private final DirectoryService directoryService;
    private final MediaService mediaService;
    private final UserRepository userRepository;
    private final ServiceNotifier notifier;
    private final ObjectMapper objectMapper;
    private final com.lifedrop.directory.repository.EnquiryLeadRepository leadRepository;
    private final com.lifedrop.directory.repository.ListingEnquiryRepository enquiryRepository;

    public BusinessService(BusinessSubmissionRepository submissionRepository,
                           DirectoryListingRepository listingRepository,
                           ListingDailyStatRepository statRepository,
                           DirectoryService directoryService,
                           MediaService mediaService,
                           UserRepository userRepository,
                           ServiceNotifier notifier,
                           ObjectMapper objectMapper,
                           com.lifedrop.directory.repository.EnquiryLeadRepository leadRepository,
                           com.lifedrop.directory.repository.ListingEnquiryRepository enquiryRepository) {
        this.leadRepository = leadRepository;
        this.enquiryRepository = enquiryRepository;
        this.submissionRepository = submissionRepository;
        this.listingRepository = listingRepository;
        this.statRepository = statRepository;
        this.directoryService = directoryService;
        this.mediaService = mediaService;
        this.userRepository = userRepository;
        this.notifier = notifier;
        this.objectMapper = objectMapper;
    }

    // ------------------------------------------------------------------ owner

    @Transactional(readOnly = true)
    public MyBusinessDto me(Long userId) {
        directoryService.requireEnabled();
        DirectoryListing listing = listingRepository.findFirstByOwnerId(userId).orElse(null);
        SubmissionDto latest = submissionRepository.findFirstByUserIdOrderByCreatedAtDesc(userId).map(this::toDto).orElse(null);
        if (listing == null) {
            return new MyBusinessDto(false, null, latest, null, 0, 0);
        }
        return new MyBusinessDto(true, directoryService.toDto(listing), latest, stats(listing.getId(), 30),
                leadRepository.countByListingIdAndSeenFalse(listing.getId()),
                leadRepository.countByListingIdAndCreatedAtAfter(listing.getId(), LocalDateTime.now().minusDays(30)));
    }

    /** Customer enquiries for the owner's business, newest first. Opening the list marks them seen. */
    @Transactional
    public List<LeadDto> leads(Long userId) {
        DirectoryListing l = listingRepository.findFirstByOwnerId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Your business is not approved yet"));
        List<LeadDto> out = new ArrayList<>();
        for (var lead : leadRepository.findTop100ByListingIdOrderByCreatedAtDesc(l.getId())) {
            enquiryRepository.findById(lead.getEnquiryId()).ifPresent(e -> {
                String cat = null;
                if (e.getCategoryId() != null) {
                    try {
                        cat = directoryService.category(e.getCategoryId()).getName();
                    } catch (BadRequestException ignored) {
                        // category removed later
                    }
                }
                out.add(new LeadDto(lead.getId(), e.getUserName(), e.getUserPhone(), e.getMessage(), e.getMohalla(), cat,
                        l.getId().equals(e.getListingId()), Boolean.TRUE.equals(lead.getSeen()), lead.getCreatedAt()));
            });
        }
        leadRepository.markAllSeen(l.getId());
        return out;
    }

    /** The owner's offer line. Takes effect immediately, no approval; blank removes it. */
    @Transactional
    public ListingDto setOffer(Long userId, String offer) {
        DirectoryListing l = listingRepository.findFirstByOwnerId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Your business is not approved yet"));
        l.setOffer(DirectoryService.blankToNull(offer));
        return directoryService.toDto(listingRepository.save(l));
    }

    /** The owner's WhatsApp, Instagram and website. Live immediately, no approval; blank removes one. */
    @Transactional
    public ListingDto setLinks(Long userId, LinksRequest req) {
        DirectoryListing l = listingRepository.findFirstByOwnerId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Your business is not approved yet"));
        l.setWhatsapp(DirectoryService.mobileOrNull(req.whatsapp()));
        l.setInstagram(DirectoryService.instagramOrNull(req.instagram()));
        l.setWebsite(DirectoryService.websiteOrNull(req.website()));
        return directoryService.toDto(listingRepository.save(l));
    }

    /** New business, or a change to the owner's live business. Either way it waits for admin approval. */
    @Transactional
    public SubmissionDto submit(Long userId, BusinessRequest req) {
        directoryService.requireEnabled();
        DirectoryListing owned = listingRepository.findFirstByOwnerId(userId).orElse(null);
        BusinessRequest clean = validate(userId, req, owned);
        Type type = owned == null ? Type.NEW : Type.EDIT;

        BusinessSubmission pending = submissionRepository.findFirstByUserIdAndStatus(userId, Status.PENDING).orElse(null);
        if (pending != null) {
            if (pending.getType() == Type.CLAIM) {
                throw new ConflictException("Your claim is waiting for approval. Please wait for the admin's decision.");
            }
            // Replace the waiting request with the newer details
            pending.setType(type);
            pending.setListingId(owned == null ? null : owned.getId());
            pending.setPayload(write(clean));
            pending.setCreatedAt(LocalDateTime.now());
            return toDto(submissionRepository.save(pending));
        }
        BusinessSubmission s = submissionRepository.save(BusinessSubmission.builder()
                .userId(userId).type(type).status(Status.PENDING)
                .listingId(owned == null ? null : owned.getId()).payload(write(clean)).build());
        notifyAdmins(type == Type.NEW ? "New business to approve" : "Business update to approve", clean.name(), s.getId());
        return toDto(s);
    }

    /** "This is my business": take over an imported listing nobody owns yet. */
    @Transactional
    public SubmissionDto claim(Long userId, Long listingId, BusinessRequest req) {
        directoryService.requireEnabled();
        if (listingRepository.findFirstByOwnerId(userId).isPresent()) {
            throw new ConflictException("You already manage a business. One account can manage one business.");
        }
        if (submissionRepository.findFirstByUserIdAndStatus(userId, Status.PENDING).isPresent()) {
            throw new ConflictException("You already have a request waiting for approval.");
        }
        DirectoryListing listing = listingRepository.findById(listingId)
                .filter(l -> Boolean.TRUE.equals(l.getActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Listing not found"));
        if (listing.getOwnerId() != null) {
            throw new ConflictException("This business is already managed by its owner.");
        }
        if (submissionRepository.existsByListingIdAndStatus(listingId, Status.PENDING)) {
            throw new ConflictException("Someone has already claimed this business. The admin is checking it.");
        }
        BusinessRequest clean = validate(userId, req, listing);
        BusinessSubmission s = submissionRepository.save(BusinessSubmission.builder()
                .userId(userId).type(Type.CLAIM).status(Status.PENDING).listingId(listingId).payload(write(clean)).build());
        notifyAdmins("Business claim to check", clean.name(), s.getId());
        return toDto(s);
    }

    /** The owner's "Open now" switch. Takes effect immediately, no approval. */
    @Transactional
    public ListingDto setOpen(Long userId, boolean open) {
        DirectoryListing l = listingRepository.findFirstByOwnerId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Your business is not approved yet"));
        l.setOpenNow(open);
        return directoryService.toDto(listingRepository.save(l));
    }

    // ------------------------------------------------------------------ admin

    @Transactional(readOnly = true)
    public List<AdminSubmissionDto> adminList(Status status) {
        List<BusinessSubmission> rows = status == null
                ? submissionRepository.findTop100ByOrderByCreatedAtDesc()
                : submissionRepository.findByStatusOrderByCreatedAtAsc(status);
        List<AdminSubmissionDto> out = new ArrayList<>();
        for (BusinessSubmission s : rows) {
            User u = userRepository.findById(s.getUserId()).orElse(null);
            OwnerDto owner = u == null ? null : new OwnerDto(u.getId(), u.getName(), u.getEmail(), u.getPhone(), u.getCreatedAt());
            ListingDto current = s.getListingId() == null ? null
                    : listingRepository.findById(s.getListingId()).map(directoryService::toDto).orElse(null);
            out.add(new AdminSubmissionDto(toDto(s), owner, current));
        }
        return out;
    }

    @Transactional
    public SubmissionDto approve(Long submissionId, Long adminId) {
        BusinessSubmission s = pending(submissionId);
        BusinessRequest req = read(s.getPayload());
        DirectoryListing listing;
        switch (s.getType()) {
            case NEW -> {
                if (listingRepository.findFirstByOwnerId(s.getUserId()).isPresent()) {
                    throw new ConflictException("This owner already has a live business. Reject this request.");
                }
                City city = directoryService.resolveCity(null);
                listing = DirectoryListing.builder().cityId(city.getId()).source("owner").ownerId(s.getUserId())
                        .active(true).build();
            }
            case EDIT -> {
                listing = listingRepository.findById(s.getListingId())
                        .filter(l -> s.getUserId().equals(l.getOwnerId()))
                        .orElseThrow(() -> new ConflictException("The owner no longer manages this business. Reject this request."));
            }
            case CLAIM -> {
                listing = listingRepository.findById(s.getListingId())
                        .orElseThrow(() -> new ConflictException("The listing no longer exists. Reject this request."));
                if (listing.getOwnerId() != null) {
                    throw new ConflictException("Another owner already manages this business. Reject this request.");
                }
                if (listingRepository.findFirstByOwnerId(s.getUserId()).isPresent()) {
                    throw new ConflictException("This owner already has a live business. Reject this request.");
                }
                listing.setOwnerId(s.getUserId());
            }
            default -> throw new IllegalStateException();
        }
        applyTo(listing, req);
        listing.setVerified(true);
        listing = listingRepository.save(listing);

        s.setListingId(listing.getId());
        s.setStatus(Status.APPROVED);
        s.setDecidedAt(LocalDateTime.now());
        s.setDecidedBy(adminId);
        s.setRejectReason(null);
        submissionRepository.save(s);

        String body = s.getType() == Type.EDIT
                ? "Your changes to " + listing.getName() + " are now live."
                : listing.getName() + " is now live in the City Directory. Your Business Dashboard is open.";
        notifier.notify(s.getUserId(), "BUSINESS_APPROVED", "Business approved 🎉", body, listing.getId());
        return toDto(s);
    }

    @Transactional
    public SubmissionDto reject(Long submissionId, Long adminId, String reason) {
        if (reason == null || reason.isBlank()) {
            throw new BadRequestException("Write the reason so the owner can fix it");
        }
        BusinessSubmission s = pending(submissionId);
        s.setStatus(Status.REJECTED);
        s.setRejectReason(reason.trim());
        s.setDecidedAt(LocalDateTime.now());
        s.setDecidedBy(adminId);
        submissionRepository.save(s);
        BusinessRequest req = read(s.getPayload());
        notifier.notify(s.getUserId(), "BUSINESS_REJECTED", "Business not approved",
                req.name() + ": " + reason.trim() + " Please fix it and send again.", s.getId());
        return toDto(s);
    }

    @Transactional(readOnly = true)
    public long pendingCount() {
        return submissionRepository.countByStatus(Status.PENDING);
    }

    // ------------------------------------------------------------------ helpers

    private BusinessSubmission pending(Long id) {
        BusinessSubmission s = submissionRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Request not found"));
        if (s.getStatus() != Status.PENDING) {
            throw new ConflictException("This request was already " + s.getStatus().name().toLowerCase() + ".");
        }
        return s;
    }

    /** Checks the request and returns a cleaned copy. Photos must be the user's own uploads or already on the listing. */
    private BusinessRequest validate(Long userId, BusinessRequest req, DirectoryListing existing) {
        DirectoryCategory cat = directoryService.category(req.categoryId());
        if (!Boolean.TRUE.equals(cat.getActive())) {
            throw new BadRequestException("Unknown category");
        }
        City city = directoryService.resolveCity(null);
        List<String> nums = PhoneNumbers.extract(req.phones());
        if (nums.isEmpty()) {
            throw new BadRequestException("Enter a valid 10-digit mobile or landline number");
        }
        Set<String> allowed = new HashSet<>();
        if (existing != null) {
            if (existing.getLogoId() != null) {
                allowed.add(existing.getLogoId());
            }
            allowed.addAll(DirectoryService.photoIds(existing));
        }
        List<String> logo = mediaService.requireOwned(userId, List.of(req.logoId()), allowed);
        List<String> photos = mediaService.requireOwned(userId, req.photoIds(), allowed);
        if (photos.isEmpty() || photos.size() > 5) {
            throw new BadRequestException("Add 1 to 5 photos");
        }
        if ((req.latitude() == null) != (req.longitude() == null)) {
            throw new BadRequestException("Location is incomplete");
        }
        return new BusinessRequest(cat.getId(), req.name().trim(), directoryService.normaliseMohalla(city.getId(), req.mohalla()),
                req.address().trim(), String.join(", ", nums), DirectoryService.mobileOrNull(req.whatsapp()),
                DirectoryService.blankToNull(req.description()), DirectoryService.blankToNull(req.hours()),
                logo.get(0), photos, req.latitude(), req.longitude());
    }

    private void applyTo(DirectoryListing l, BusinessRequest r) {
        l.setCategoryId(r.categoryId());
        l.setName(r.name());
        l.setMohalla(r.mohalla());
        l.setAddress(r.address());
        List<String> nums = PhoneNumbers.extract(r.phones());
        l.setPhone(nums.isEmpty() ? null : nums.get(0));
        l.setPhones(nums.isEmpty() ? null : String.join(", ", nums));
        l.setWhatsapp(r.whatsapp());
        l.setDescription(r.description());
        l.setHours(r.hours());
        l.setLogoId(r.logoId());
        l.setPhotoIds(String.join(",", r.photoIds()));
        l.setLatitude(r.latitude());
        l.setLongitude(r.longitude());
    }

    private StatsDto stats(Long listingId, int days) {
        LocalDate from = LocalDate.now(DirectoryService.IST).minusDays(days - 1L);
        List<ListingDailyStat> rows = statRepository.findByListingIdAndDayGreaterThanEqualOrderByDayAsc(listingId, from);
        long v = 0, c = 0, w = 0, sh = 0;
        List<DayStat> list = new ArrayList<>();
        for (ListingDailyStat r : rows) {
            v += r.getViews();
            c += r.getCalls();
            w += r.getWhatsapps();
            sh += r.getShares();
            list.add(new DayStat(r.getDay(), r.getViews(), r.getCalls(), r.getWhatsapps(), r.getShares()));
        }
        return new StatsDto(v, c, w, sh, list);
    }

    private void notifyAdmins(String title, String businessName, Long submissionId) {
        for (User admin : userRepository.findByRole(Role.ADMIN)) {
            notifier.notify(admin.getId(), "BUSINESS_SUBMITTED", title, businessName + " is waiting for your approval.", submissionId);
        }
    }

    private SubmissionDto toDto(BusinessSubmission s) {
        BusinessRequest r = read(s.getPayload());
        String catName = null;
        try {
            catName = directoryService.category(r.categoryId()).getName();
        } catch (BadRequestException ignored) {
            // category removed later; show without a name
        }
        return new SubmissionDto(s.getId(), s.getType().name(), s.getStatus().name(), s.getRejectReason(), s.getListingId(),
                s.getCreatedAt(), s.getDecidedAt(), r, catName, MediaService.url(r.logoId()),
                r.photoIds() == null ? List.of() : r.photoIds().stream().map(MediaService::url).toList());
    }

    private String write(BusinessRequest r) {
        try {
            return objectMapper.writeValueAsString(r);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Could not save the business details", e);
        }
    }

    private BusinessRequest read(String json) {
        try {
            return objectMapper.readValue(json, BusinessRequest.class);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Stored business details are unreadable", e);
        }
    }
}
