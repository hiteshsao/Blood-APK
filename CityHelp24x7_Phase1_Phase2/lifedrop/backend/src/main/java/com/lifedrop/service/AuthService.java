package com.lifedrop.service;

import com.lifedrop.dto.AuthResponse;
import com.lifedrop.dto.LoginRequest;
import com.lifedrop.dto.RegisterRequest;
import com.lifedrop.dto.UserSummary;
import com.lifedrop.entity.User;
import com.lifedrop.enums.Role;
import com.lifedrop.exception.BadRequestException;
import com.lifedrop.exception.ResourceNotFoundException;
import com.lifedrop.repository.UserRepository;
import com.lifedrop.security.JwtUtil;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Service handling registration, login, and profile lookups.
 */
@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final LoginAttemptLimiter loginAttemptLimiter;
    private final OtpService otpService;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtUtil jwtUtil,
            LoginAttemptLimiter loginAttemptLimiter,
            OtpService otpService
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
        this.loginAttemptLimiter = loginAttemptLimiter;
        this.otpService = otpService;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();

        if (userRepository.existsByEmail(normalizedEmail)) {
            throw new BadRequestException("Email is already registered: " + normalizedEmail);
        }

        Role effectiveRole = request.getRole() != null ? request.getRole() : Role.USER;
        if (effectiveRole == Role.ADMIN) {
            throw new BadRequestException("Cannot self-register with ADMIN role");
        }

        boolean isDonor = Boolean.TRUE.equals(request.getDonor()) || effectiveRole == Role.DONOR;

        // Donor-specific validations
        if (isDonor) {
            if (request.getBloodGroup() == null) {
                throw new BadRequestException("Blood group is required for donors");
            }
            if (request.getAge() == null || request.getAge() < 18 || request.getAge() > 65) {
                throw new BadRequestException("Donor must be between 18 and 65 years old");
            }
        }

        User user = User.builder()
                .name(request.getName().trim())
                .email(normalizedEmail)
                .password(passwordEncoder.encode(request.getPassword()))
                .phone(request.getPhone().trim())
                .role(effectiveRole)
                .donorEnabled(isDonor)
                .bloodGroup(request.getBloodGroup())
                .age(request.getAge())
                .gender(request.getGender())
                .city(request.getCity())
                .latitude(request.getLatitude())
                .longitude(request.getLongitude())
                .available(true)
                .active(true)
                .build();

        User savedUser = userRepository.save(user);
        String token = jwtUtil.generateToken(savedUser);

        return AuthResponse.builder()
                .token(token)
                .user(UserSummary.fromUser(savedUser))
                .build();
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        return login(request, null);
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request, String clientIp) {
        String normalizedEmail = request.getEmail().trim().toLowerCase();
        loginAttemptLimiter.checkAllowed(normalizedEmail, clientIp);

        User user = userRepository.findByEmail(normalizedEmail).orElse(null);
        if (user == null || !passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            loginAttemptLimiter.recordFailure(normalizedEmail);
            throw new BadCredentialsException("Invalid email or password");
        }

        if (!Boolean.TRUE.equals(user.getActive())) {
            throw new BadRequestException("Account has been deactivated. Please contact support.");
        }

        loginAttemptLimiter.recordSuccess(normalizedEmail);
        return authResponse(user);
    }

    /** Forgot password step 2: verify the emailed code, set the new password, sign out other devices. */
    @Transactional
    public AuthResponse resetPassword(String email, String otp, String newPassword, String clientIp) {
        User user = otpService.consumeOtp(email, otp, clientIp);
        user.setPassword(passwordEncoder.encode(newPassword));
        user.setTokenVersion(user.currentTokenVersion() + 1);
        userRepository.save(user);
        loginAttemptLimiter.recordSuccess(user.getEmail());
        return authResponse(user);
    }

    /** Logged-in password change. Returns a fresh token; tokens on other devices stop working. */
    @Transactional
    public AuthResponse changePassword(Long userId, String currentPassword, String newPassword) {
        User user = findActive(userId);
        if (!passwordEncoder.matches(currentPassword, user.getPassword())) {
            throw new BadRequestException("Current password is incorrect");
        }
        if (passwordEncoder.matches(newPassword, user.getPassword())) {
            throw new BadRequestException("New password must be different from the current one");
        }
        user.setPassword(passwordEncoder.encode(newPassword));
        user.setTokenVersion(user.currentTokenVersion() + 1);
        userRepository.save(user);
        return authResponse(user);
    }

    /** Signs out every device (all existing tokens become invalid). */
    @Transactional
    public void logoutAllDevices(Long userId) {
        User user = findActive(userId);
        user.setTokenVersion(user.currentTokenVersion() + 1);
        user.setPushToken(null);
        userRepository.save(user);
    }

    private User findActive(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));
        if (!Boolean.TRUE.equals(user.getActive())) {
            throw new BadRequestException("Account has been deactivated.");
        }
        return user;
    }

    private AuthResponse authResponse(User user) {
        return AuthResponse.builder()
                .token(jwtUtil.generateToken(user))
                .user(UserSummary.fromUser(user))
                .build();
    }

    @Transactional(readOnly = true)
    public UserSummary getCurrentUser(String email) {
        if (email == null) {
            throw new BadCredentialsException("Authentication required");
        }
        User user = userRepository.findByEmail(email.trim().toLowerCase())
                .orElseThrow(() -> new ResourceNotFoundException("User", "email", email));
        return UserSummary.fromUser(user);
    }
}
