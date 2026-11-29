package com.lifedrop.security;

import com.lifedrop.enums.Role;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.function.Function;

/**
 * JWT utility for token generation, extraction, and validation using JJWT 0.12.x.
 */
@Component
public class JwtUtil {

    private final String secret;
    private final long expirationMs;

    public JwtUtil(
            @Value("${app.jwt.secret:LifeDropDefaultDevSecret_ChangeMe_In_Production_1234567890abcdef}") String secret,
            @Value("${app.jwt.expiration-ms:86400000}") long expirationMs
    ) {
        this.secret = secret;
        this.expirationMs = expirationMs;
    }

    private SecretKey getSigningKey() {
        byte[] keyBytes = secret.getBytes(StandardCharsets.UTF_8);
        return Keys.hmacShaKeyFor(keyBytes);
    }

    /**
     * Generates a signed JWT with subject = email, claims = role, userId.
     */
    public String generateToken(String email, Role role, Long userId) {
        return generateToken(email, role, userId, 0);
    }

    /** Preferred: embeds the user's token version so old tokens die after a password change or block. */
    public String generateToken(com.lifedrop.entity.User user) {
        return generateToken(user.getEmail(), user.getRole(), user.getId(), user.currentTokenVersion());
    }

    public String generateToken(String email, Role role, Long userId, int tokenVersion) {
        long now = System.currentTimeMillis();
        return Jwts.builder()
                .subject(email)
                .claim("role", role != null ? role.name() : null)
                .claim("userId", userId)
                .claim("tv", tokenVersion)
                .issuedAt(new Date(now))
                .expiration(new Date(now + expirationMs))
                .signWith(getSigningKey())
                .compact();
    }

    public String extractEmail(String token) {
        return extractClaim(token, Claims::getSubject);
    }

    public String extractRole(String token) {
        return extractAllClaims(token).get("role", String.class);
    }

    public Long extractUserId(String token) {
        Object userId = extractAllClaims(token).get("userId");
        if (userId instanceof Number number) {
            return number.longValue();
        }
        return null;
    }

    public Date extractExpiration(String token) {
        return extractClaim(token, Claims::getExpiration);
    }

    public <T> T extractClaim(String token, Function<Claims, T> claimsResolver) {
        final Claims claims = extractAllClaims(token);
        return claimsResolver.apply(claims);
    }

    public Claims extractAllClaims(String token) {
        return Jwts.parser()
                .verifyWith(getSigningKey())
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public boolean isTokenExpired(String token) {
        try {
            return extractExpiration(token).before(new Date());
        } catch (Exception e) {
            return true;
        }
    }

    public boolean isTokenValid(String token, UserDetails userDetails) {
        try {
            final String email = extractEmail(token);
            if (email == null || !email.equalsIgnoreCase(userDetails.getUsername()) || isTokenExpired(token)) {
                return false;
            }
            if (!userDetails.isEnabled()) {
                return false; // blocked / deleted accounts lose access immediately
            }
            if (userDetails instanceof UserPrincipal principal) {
                Object tv = extractAllClaims(token).get("tv");
                int tokenVersion = tv instanceof Number n ? n.intValue() : 0;
                return tokenVersion == principal.getTokenVersion();
            }
            return true;
        } catch (JwtException | IllegalArgumentException e) {
            return false;
        }
    }

    public boolean validateToken(String token) {
        try {
            extractAllClaims(token);
            return !isTokenExpired(token);
        } catch (JwtException | IllegalArgumentException e) {
            return false;
        }
    }
}
