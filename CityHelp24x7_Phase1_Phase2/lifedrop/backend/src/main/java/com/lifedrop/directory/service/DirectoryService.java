package com.lifedrop.directory.service;

import com.lifedrop.config.FeatureProperties;
import com.lifedrop.directory.entity.DirectoryCategory;
import com.lifedrop.directory.entity.DirectoryListing;
import com.lifedrop.directory.repository.DirectoryCategoryRepository;
import com.lifedrop.directory.repository.DirectoryListingRepository;
import com.lifedrop.dto.PageResponse;
import com.lifedrop.entity.City;
import com.lifedrop.exception.BadRequestException;
import com.lifedrop.exception.ResourceNotFoundException;
import com.lifedrop.repository.CityRepository;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** City directory: browse categories, search listings, and admin maintenance. */
@Service
public class DirectoryService {

    public record CategoryDto(Long id, Integer code, String name, String section, long count) {
    }

    public record ListingDto(Long id, Long categoryId, String categoryName, String section, String name,
                             String address, String phone, String phones, boolean verified, boolean active) {
    }

    public record ListingRequest(
            @NotNull(message = "Category is required") Long categoryId,
            @NotBlank(message = "Name is required") @Size(max = 150, message = "Name is too long") String name,
            @Size(max = 255, message = "Address is too long") String address,
            @Size(max = 120, message = "Phone list is too long") String phones,
            Boolean verified
    ) {
    }

    private final DirectoryCategoryRepository categoryRepository;
    private final DirectoryListingRepository listingRepository;
    private final CityRepository cityRepository;
    private final FeatureProperties features;

    public DirectoryService(DirectoryCategoryRepository categoryRepository,
                            DirectoryListingRepository listingRepository,
                            CityRepository cityRepository,
                            FeatureProperties features) {
        this.categoryRepository = categoryRepository;
        this.listingRepository = listingRepository;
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
    public PageResponse<ListingDto> search(Long cityId, Long categoryId, String q, int page, int size, boolean includeHidden) {
        requireEnabled();
        City city = resolveCity(cityId);
        Page<DirectoryListing> p = listingRepository.search(city.getId(), categoryId, q == null ? "" : q.trim(), includeHidden,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100),
                        Sort.by(Sort.Order.desc("verified"), Sort.Order.asc("name"))));
        Map<Long, DirectoryCategory> cats = new HashMap<>();
        categoryRepository.findAll().forEach(c -> cats.put(c.getId(), c));
        return PageResponse.from(p.map(l -> toDto(l, cats.get(l.getCategoryId()))));
    }

    @Transactional(readOnly = true)
    public ListingDto get(Long id) {
        requireEnabled();
        DirectoryListing l = listingRepository.findById(id)
                .filter(x -> Boolean.TRUE.equals(x.getActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Listing not found"));
        return toDto(l, categoryRepository.findById(l.getCategoryId()).orElse(null));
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

    private void apply(DirectoryListing l, ListingRequest req) {
        category(req.categoryId());
        l.setCategoryId(req.categoryId());
        l.setName(req.name().trim());
        l.setAddress(req.address() == null || req.address().isBlank() ? null : req.address().trim());
        List<String> nums = PhoneNumbers.extract(req.phones());
        if (req.phones() != null && !req.phones().isBlank() && nums.isEmpty()) {
            throw new BadRequestException("Enter a valid 10-digit mobile or landline number");
        }
        l.setPhone(nums.isEmpty() ? null : nums.get(0));
        l.setPhones(nums.isEmpty() ? null : String.join(", ", nums));
        if (req.verified() != null) {
            l.setVerified(req.verified());
        }
    }

    private DirectoryCategory category(Long id) {
        return categoryRepository.findById(id).orElseThrow(() -> new BadRequestException("Unknown category"));
    }

    private static ListingDto toDto(DirectoryListing l, DirectoryCategory c) {
        return new ListingDto(l.getId(), l.getCategoryId(), c == null ? null : c.getName(), c == null ? null : c.getSection(),
                l.getName(), l.getAddress(), l.getPhone(), l.getPhones(),
                Boolean.TRUE.equals(l.getVerified()), Boolean.TRUE.equals(l.getActive()));
    }
}
