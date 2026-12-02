package com.lifedrop.dto;

import com.lifedrop.entity.User;
import com.lifedrop.enums.BloodGroup;
import com.lifedrop.enums.Role;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Lightweight safe user summary returned after authentication and profile views.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UserSummary {

    private Long id;
    private String name;
    private String email;
    private Role role;
    private Boolean donorEnabled;
    private BloodGroup bloodGroup;
    private String city;
    private Long cityId;
    private Boolean available;
    private String photoUrl;
    private Boolean canDonatePlatelets;
    private String mohalla;

    public static UserSummary fromUser(User user) {
        if (user == null) {
            return null;
        }
        return UserSummary.builder()
                .id(user.getId())
                .name(user.getName())
                .email(user.getEmail())
                .role(user.getRole())
                .donorEnabled(Boolean.TRUE.equals(user.getDonorEnabled()))
                .bloodGroup(user.getBloodGroup())
                .city(user.getCity())
                .cityId(user.getCityId())
                .available(user.getAvailable())
                .photoUrl(user.getPhotoUrl())
                .canDonatePlatelets(Boolean.TRUE.equals(user.getCanDonatePlatelets()))
                .mohalla(user.getMohalla())
                .build();
    }
}
