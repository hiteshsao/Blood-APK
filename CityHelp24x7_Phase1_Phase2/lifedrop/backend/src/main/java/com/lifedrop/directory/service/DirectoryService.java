package com.lifedrop.directory.service;

import com.lifedrop.config.FeatureProperties;
import com.lifedrop.directory.entity.DirectoryCategory;
import com.lifedrop.directory.entity.DirectoryListing;
import com.lifedrop.directory.entity.ListingDailyStat;
import com.lifedrop.directory.entity.Locality;
import com.lifedrop.directory.repository.DirectoryCategoryRepository;
import com.lifedrop.directory.repository.DirectoryListingRepository;
import com.lifedrop.directory.repository.ListingDailyStatRepository;
import com.lifedrop.directory.repository.LocalityRepository;
import com.lifedrop.dto.PageResponse;
import com.lifedrop.entity.City;
import com.lifedrop.exception.BadRequestException;
import com.lifedrop.exception.ConflictException;
import com.lifedrop.exception.ResourceNotFoundException;
import com.lifedrop.media.MediaService;
import com.lifedrop.repository.CityRepository;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** City directory: browse categories and areas, search listings, track contact clicks, and admin maintenance. */
@Service
public class DirectoryService {

    public static final ZoneId IST = ZoneId.of("Asia/Kolkata");

    public record CategoryDto(Long id, Integer code, String name, String section, long count) {
    }

    public record LocalityDto(Long id, String name, boolean active) {
    }

    public record ListingDto(Long id, Long categoryId, String categoryName, String section, String name,
                             String mohalla, String address, String phone, String phones, String whatsapp,
                             String description, String hours, String logoUrl, List<String> photoUrls,
                             Double latitude, Double longitude,
                             boolean verified, boolean active, boolean featured, boolean openNow, boolean claimed,
                             Double rating, int ratingCount, String offer, Double distanceKm,
                             String instagram, String website) {
    }

    /**
     * Extra filters for the public directory search. lat/lng (the user's position) add distanceKm to each result;
     * sort is relevance (default), distance or rating.
     */
    public record SearchFilters(Double lat, Double lng, boolean openNow, boolean verifiedOnly, Double minRating, String sort) {
        public boolean hasPoint() {
            return lat != null && lng != null;
        }
    }

    public record SuggestListing(Long id, String name, String categoryName, String mohalla) {
    }

    /** Typeahead: matching categories, businesses and areas. */
    public record Suggestions(List<CategoryDto> categories, List<SuggestListing> listings, List<String> areas) {
    }

    public record ListingRequest(
            @NotNull(message = "Category is required") Long categoryId,
            @NotBlank(message = "Name is required") @Size(max = 150, message = "Name is too long") String name,
            @Size(max = 80, message = "Area name is too long") String mohalla,
            @Size(max = 255, message = "Address is too long") String address,
            @Size(max = 120, message = "Phone list is too long") String phones,
            @Size(max = 20, message = "WhatsApp number is too long") String whatsapp,
            @Size(max = 1500, message = "Description is too long") String description,
            @Size(max = 120, message = "Hours text is too long") String hours,
            Boolean verified,
            Boolean featured
    ) {
    }

    public record LocalityRequest(@NotBlank(message = "Area name is required") @Size(max = 80) String name) {
    }

    /** What a user did on a listing. */
    public enum TrackType { VIEW, CALL, WHATSAPP, SHARE }

    private final DirectoryCategoryRepository categoryRepository;
    private final DirectoryListingRepository listingRepository;
    private final LocalityRepository localityRepository;
    private final ListingDailyStatRepository statRepository;
    private final CityRepository cityRepository;
    private final FeatureProperties features;

    public DirectoryService(DirectoryCategoryRepository categoryRepository,
                            DirectoryListingRepository listingRepository,
                            LocalityRepository localityRepository,
                            ListingDailyStatRepository statRepository,
                            CityRepository cityRepository,
                            FeatureProperties features) {
        this.categoryRepository = categoryRepository;
        this.listingRepository = listingRepository;
        this.localityRepository = localityRepository;
        this.statRepository = statRepository;
        this.cityRepository = cityRepository;
        this.features = features;
    }

    public void requireEnabled() {
        if (!features.isDirectory()) {
            throw new ResourceNotFoundException("City directory is not enabled");
        }
    }

    /** The requested city if active, else the first launch city. */
    public City resolveCity(Long cityId) {
        List<City> active = cityRepository.findByActiveTrueOrderBySortOrderAscNameAsc();
        if (cityId != null) {
            return active.stream().filter(c -> c.getId().equals(cityId)).findFirst()
                    .orElseThrow(() -> new BadRequestException("This city is not available yet"));
        }
        return active.stream().findFirst().orElseThrow(() -> new ResourceNotFoundException("No active city"));
    }

    /** Categories that have at least one listing in the city, biggest first within each section. */
    @Transactional(readOnly = true)
    public List<CategoryDto> categories(Long cityId, boolean includeEmpty) {
        requireEnabled();
        City city = resolveCity(cityId);
        Map<Long, Long> counts = new HashMap<>();
        for (Object[] row : listingRepository.countActiveByCategory(city.getId())) {
            counts.put((Long) row[0], (Long) row[1]);
        }
        return categoryRepository.findAll().stream()
                .filter(c -> Boolean.TRUE.equals(c.getActive()))
                .map(c -> new CategoryDto(c.getId(), c.getCode(), c.getName(), c.getSection(), counts.getOrDefault(c.getId(), 0L)))
                .filter(c -> includeEmpty || c.count() > 0)
                .sorted(Comparator.comparing(CategoryDto::section).thenComparing(CategoryDto::count, Comparator.reverseOrder())
                        .thenComparing(CategoryDto::name))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<LocalityDto> localities(Long cityId, boolean includeHidden) {
        requireEnabled();
        City city = resolveCity(cityId);
        return localityRepository.findByCityIdOrderByNameAsc(city.getId()).stream()
                .filter(l -> includeHidden || Boolean.TRUE.equals(l.getActive()))
                .map(l -> new LocalityDto(l.getId(), l.getName(), Boolean.TRUE.equals(l.getActive())))
                .toList();
    }

    /** Returns the canonical area name if it is in the city's list; "Other" text is allowed as typed. */
    public String normaliseMohalla(Long cityId, String mohalla) {
        if (mohalla == null || mohalla.isBlank()) {
            return null;
        }
        String m = mohalla.trim().replaceAll("\\s+", " ");
        return localityRepository.findByCityIdAndNameIgnoreCase(cityId, m).map(Locality::getName).orElse(m);
    }

    @Transactional(readOnly = true)
    public PageResponse<ListingDto> search(Long cityId, Long categoryId, String mohalla, String q, int page, int size,
                                           boolean includeHidden) {
        requireEnabled();
        City city = resolveCity(cityId);
        Page<DirectoryListing> p = listingRepository.search(city.getId(), categoryId,
                mohalla == null ? "" : mohalla.trim(), q == null ? "" : q.trim(), includeHidden,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100),
                        Sort.by(Sort.Order.desc("featured"), Sort.Order.desc("verified"), Sort.Order.asc("name"))));
        Map<Long, DirectoryCategory> cats = new HashMap<>();
        categoryRepository.findAll().forEach(c -> cats.put(c.getId(), c));
        return PageResponse.from(p.map(l -> toDto(l, cats.get(l.getCategoryId()))));
    }

    /**
     * Public search with filters and sorting. A city has a few hundred to a few thousand listings, so the
     * matches are filtered and sorted in memory (distance and rating cannot be sorted in the query).
     */
    @Transactional(readOnly = true)
    public PageResponse<ListingDto> browse(Long cityId, Long categoryId, String mohalla, String q, SearchFilters f,
                                           int page, int size) {
        requireEnabled();
        City city = resolveCity(cityId);
        if (f.hasPoint() && (f.lat() < -90 || f.lat() > 90 || f.lng() < -180 || f.lng() > 180)) {
            throw new BadRequestException("Invalid location");
        }
        Map<Long, DirectoryCategory> cats = new HashMap<>();
        categoryRepository.findAll().forEach(c -> cats.put(c.getId(), c));
        List<ListingDto> rows = new java.util.ArrayList<>();
        for (DirectoryListing l : listingRepository.searchAll(city.getId(), categoryId,
                mohalla == null ? "" : mohalla.trim(), q == null ? "" : q.trim())) {
            if (f.openNow() && Boolean.FALSE.equals(l.getOpenNow())) {
                continue;
            }
            if (f.verifiedOnly() && !Boolean.TRUE.equals(l.getVerified())) {
                continue;
            }
            if (f.minRating() != null && (l.getRatingAvg() == null || l.getRatingAvg() < f.minRating())) {
                continue;
            }
            Double distance = null;
            if (f.hasPoint() && l.getLatitude() != null && l.getLongitude() != null) {
                distance = com.lifedrop.util.DistanceCalculator.roundToOneDecimal(
                        com.lifedrop.util.DistanceCalculator.calculateDistance(f.lat(), f.lng(), l.getLatitude(), l.getLongitude()));
            }
            rows.add(toDto(l, cats.get(l.getCategoryId()), distance));
        }
        Comparator<ListingDto> byName = Comparator.comparing(ListingDto::name, String.CASE_INSENSITIVE_ORDER);
        Comparator<ListingDto> byRating = Comparator.comparing((ListingDto d) -> d.rating() == null ? 0.0 : d.rating(), Comparator.reverseOrder())
                .thenComparing(ListingDto::ratingCount, Comparator.reverseOrder());
        Comparator<ListingDto> order = switch (f.sort() == null ? "" : f.sort().toLowerCase()) {
            case "distance" -> Comparator.comparing(ListingDto::distanceKm, Comparator.nullsLast(Comparator.<Double>naturalOrder()))
                    .thenComparing(byName);
            case "rating" -> byRating.thenComparing(byName);
            default -> Comparator.comparing(ListingDto::featured, Comparator.reverseOrder())
                    .thenComparing(ListingDto::verified, Comparator.reverseOrder())
                    .thenComparing(byRating)
                    .thenComparing(byName);
        };
        rows.sort(order);
        return PageResponse.of(rows, Math.max(page, 0), Math.min(Math.max(size, 1), 100));
    }

    /** Typeahead for the search box: up to 5 categories, 6 businesses and 3 areas matching q. */
    @Transactional(readOnly = true)
    public Suggestions suggest(Long cityId, String q) {
        requireEnabled();
        String needle = q == null ? "" : q.trim().toLowerCase();
        if (needle.length() < 2) {
            return new Suggestions(List.of(), List.of(), List.of());
        }
        City city = resolveCity(cityId);
        List<CategoryDto> cats = categories(city.getId(), false).stream()
                .filter(c -> c.name().toLowerCase().contains(needle))
                .sorted(Comparator.comparing((CategoryDto c) -> !c.name().toLowerCase().startsWith(needle))
                        .thenComparing(CategoryDto::count, Comparator.reverseOrder()))
                .limit(5).toList();
        Map<Long, DirectoryCategory> catById = new HashMap<>();
        categoryRepository.findAll().forEach(c -> catById.put(c.getId(), c));
        List<SuggestListing> listings = listingRepository.nameMatches(city.getId(), needle, PageRequest.of(0, 6)).stream()
                .map(l -> new SuggestListing(l.getId(), l.getName(),
                        catById.containsKey(l.getCategoryId()) ? catById.get(l.getCategoryId()).getName() : null, l.getMohalla()))
                .toList();
        List<String> areas = localityRepository.findByCityIdOrderByNameAsc(city.getId()).stream()
                .filter(l -> Boolean.TRUE.equals(l.getActive()) && l.getName().toLowerCase().contains(needle))
                .map(Locality::getName).limit(3).toList();
        return new Suggestions(cats, listings, areas);
    }

    /** One visible listing. Counts a view unless the viewer is the owner. */
    @Transactional
    public ListingDto get(Long id, Long viewerId) {
        requireEnabled();
        DirectoryListing l = listingRepository.findById(id)
                .filter(x -> Boolean.TRUE.equals(x.getActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Listing not found"));
        if (viewerId == null || !viewerId.equals(l.getOwnerId())) {
            bump(l.getId(), TrackType.VIEW);
        }
        return toDto(l, categoryRepository.findById(l.getCategoryId()).orElse(null));
    }

    /** Records a call / WhatsApp / share tap on a visible listing. */
    @Transactional
    public void track(Long id, TrackType type) {
        requireEnabled();
        DirectoryListing l = listingRepository.findById(id)
                .filter(x -> Boolean.TRUE.equals(x.getActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Listing not found"));
        bump(l.getId(), type);
    }

    synchronized void bump(Long listingId, TrackType type) {
        LocalDate today = LocalDate.now(IST);
        ListingDailyStat s = statRepository.findByListingIdAndDay(listingId, today)
                .orElseGet(() -> ListingDailyStat.builder().listingId(listingId).day(today).build());
        switch (type) {
            case VIEW -> s.setViews(s.getViews() + 1);
            case CALL -> s.setCalls(s.getCalls() + 1);
            case WHATSAPP -> s.setWhatsapps(s.getWhatsapps() + 1);
            case SHARE -> s.setShares(s.getShares() + 1);
        }
        statRepository.save(s);
    }

    // ------------------------------------------------------------------ admin

    @Transactional
    public ListingDto create(ListingRequest req) {
        DirectoryCategory cat = category(req.categoryId());
        City city = resolveCity(null);
        DirectoryListing l = DirectoryListing.builder().cityId(city.getId()).source("admin").build();
        apply(l, req);
        return toDto(listingRepository.save(l), cat);
    }

    @Transactional
    public ListingDto update(Long id, ListingRequest req) {
        DirectoryListing l = listingRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Listing not found"));
        apply(l, req);
        return toDto(listingRepository.save(l), category(l.getCategoryId()));
    }

    @Transactional
    public ListingDto setActive(Long id, boolean active) {
        DirectoryListing l = listingRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Listing not found"));
        l.setActive(active);
        return toDto(listingRepository.save(l), category(l.getCategoryId()));
    }

    @Transactional
    public ListingDto setFeatured(Long id, boolean featured) {
        DirectoryListing l = listingRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Listing not found"));
        l.setFeatured(featured);
        return toDto(listingRepository.save(l), category(l.getCategoryId()));
    }

    @Transactional
    public LocalityDto addLocality(LocalityRequest req) {
        City city = resolveCity(null);
        String name = req.name().trim().replaceAll("\\s+", " ");
        if (localityRepository.findByCityIdAndNameIgnoreCase(city.getId(), name).isPresent()) {
            throw new ConflictException("This area is already in the list");
        }
        Locality l = localityRepository.save(Locality.builder().cityId(city.getId()).name(name).active(true).build());
        return new LocalityDto(l.getId(), l.getName(), true);
    }

    @Transactional
    public LocalityDto setLocalityActive(Long id, boolean active) {
        Locality l = localityRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Area not found"));
        l.setActive(active);
        localityRepository.save(l);
        return new LocalityDto(l.getId(), l.getName(), active);
    }

    private void apply(DirectoryListing l, ListingRequest req) {
        category(req.categoryId());
        l.setCategoryId(req.categoryId());
        l.setName(req.name().trim());
        l.setMohalla(normaliseMohalla(l.getCityId(), req.mohalla()));
        l.setAddress(blankToNull(req.address()));
        List<String> nums = PhoneNumbers.extract(req.phones());
        if (req.phones() != null && !req.phones().isBlank() && nums.isEmpty()) {
            throw new BadRequestException("Enter a valid 10-digit mobile or landline number");
        }
        l.setPhone(nums.isEmpty() ? null : nums.get(0));
        l.setPhones(nums.isEmpty() ? null : String.join(", ", nums));
        l.setWhatsapp(mobileOrNull(req.whatsapp()));
        l.setDescription(blankToNull(req.description()));
        l.setHours(blankToNull(req.hours()));
        if (req.verified() != null) {
            l.setVerified(req.verified());
        }
        if (req.featured() != null) {
            l.setFeatured(req.featured());
        }
    }

    DirectoryCategory category(Long id) {
        return categoryRepository.findById(id).orElseThrow(() -> new BadRequestException("Unknown category"));
    }

    static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    /** A 10-digit Indian mobile number, or null if blank. Rejects anything else. */
    private static final java.util.regex.Pattern IG_HANDLE = java.util.regex.Pattern.compile("[A-Za-z0-9._]{1,30}");

    /** "@name", "name" or an instagram.com/name link -> "name"; blank -> null. */
    static String instagramOrNull(String s) {
        if (s == null || s.isBlank()) {
            return null;
        }
        String v = s.trim();
        v = v.replaceFirst("(?i)^(https?://)?(www\\.|m\\.)?(instagram\\.com|instagr\\.am)/", "");
        v = v.replaceFirst("^@", "");
        int cut = v.indexOf('?');
        if (cut >= 0) {
            v = v.substring(0, cut);
        }
        v = v.replaceAll("/+$", "");
        if (!IG_HANDLE.matcher(v).matches() || v.startsWith(".") || v.endsWith(".") || v.contains("..")) {
            throw new BadRequestException("Enter your Instagram username, e.g. @yourshop");
        }
        return v;
    }

    /** "shop.com" or "https://shop.com/..." -> a full http(s) URL; blank -> null. */
    static String websiteOrNull(String s) {
        if (s == null || s.isBlank()) {
            return null;
        }
        String v = s.trim();
        if (!v.matches("(?i)^https?://.*")) {
            v = "https://" + v;
        }
        try {
            java.net.URI uri = new java.net.URI(v);
            String host = uri.getHost();
            String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase();
            if (v.length() > 200 || host == null || !host.contains(".") || host.startsWith(".") || host.endsWith(".")
                    || uri.getUserInfo() != null || !(scheme.equals("http") || scheme.equals("https"))) {
                throw new BadRequestException("Enter a valid website, e.g. www.yourshop.com");
            }
            return v;
        } catch (java.net.URISyntaxException e) {
            throw new BadRequestException("Enter a valid website, e.g. www.yourshop.com");
        }
    }

    static String mobileOrNull(String s) {
        if (s == null || s.isBlank()) {
            return null;
        }
        List<String> nums = PhoneNumbers.extract(s);
        if (nums.isEmpty() || !nums.get(0).matches("[6-9]\\d{9}")) {
            throw new BadRequestException("Enter a valid 10-digit WhatsApp number");
        }
        return nums.get(0);
    }

    static List<String> photoIds(DirectoryListing l) {
        if (l.getPhotoIds() == null || l.getPhotoIds().isBlank()) {
            return List.of();
        }
        return Arrays.stream(l.getPhotoIds().split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList();
    }

    public ListingDto toDto(DirectoryListing l) {
        return toDto(l, categoryRepository.findById(l.getCategoryId()).orElse(null));
    }

    static ListingDto toDto(DirectoryListing l, DirectoryCategory c) {
        return toDto(l, c, null);
    }

    static ListingDto toDto(DirectoryListing l, DirectoryCategory c, Double distanceKm) {
        Double rating = l.getRatingAvg() == null ? null : Math.round(l.getRatingAvg() * 10.0) / 10.0;
        return new ListingDto(l.getId(), l.getCategoryId(), c == null ? null : c.getName(), c == null ? null : c.getSection(),
                l.getName(), l.getMohalla(), l.getAddress(), l.getPhone(), l.getPhones(), l.getWhatsapp(),
                l.getDescription(), l.getHours(), MediaService.url(l.getLogoId()),
                photoIds(l).stream().map(MediaService::url).toList(),
                l.getLatitude(), l.getLongitude(),
                Boolean.TRUE.equals(l.getVerified()), Boolean.TRUE.equals(l.getActive()),
                Boolean.TRUE.equals(l.getFeatured()), !Boolean.FALSE.equals(l.getOpenNow()), l.getOwnerId() != null,
                rating, l.getRatingCount() == null ? 0 : l.getRatingCount(), l.getOffer(), distanceKm,
                l.getInstagram(), l.getWebsite());
    }
}
