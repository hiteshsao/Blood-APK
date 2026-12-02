package com.lifedrop.dto;

import com.lifedrop.enums.BloodGroup;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Payload for broadcasting an emergency SOS blood alert.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SosRequestDto {

    @NotBlank(message = "Patient name is required")
    private String patientName;

    @NotNull(message = "Blood group is required")
    private BloodGroup bloodGroup;

    private String city;

    @NotNull(message = "Latitude is required")
    @DecimalMin(value = "-90.0", message = "Latitude must be between -90 and 90")
    @DecimalMax(value = "90.0", message = "Latitude must be between -90 and 90")
    private Double latitude;

    @NotNull(message = "Longitude is required")
    @DecimalMin(value = "-180.0", message = "Longitude must be between -180 and 180")
    @DecimalMax(value = "180.0", message = "Longitude must be between -180 and 180")
    private Double longitude;

    private String message;

    /** BLOOD (default) or PLATELETS. */
    private com.lifedrop.enums.RequestType requestType;

    @jakarta.validation.constraints.NotBlank(message = "Choose the patient's mohalla / area")
    @jakarta.validation.constraints.Size(max = 120, message = "Mohalla name is too long")
    private String mohalla;

    @jakarta.validation.constraints.Size(max = 160, message = "Hospital name is too long")
    private String hospital;

    @jakarta.validation.constraints.Size(max = 300, message = "Address is too long")
    private String addressLine;

    @jakarta.validation.constraints.Size(max = 160, message = "Landmark is too long")
    private String landmark;
}
