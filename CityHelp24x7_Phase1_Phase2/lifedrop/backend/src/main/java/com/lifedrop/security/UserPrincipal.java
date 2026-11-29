package com.lifedrop.security;

import com.lifedrop.entity.User;
import com.lifedrop.enums.Role;
import lombok.Getter;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Collection;
import java.util.Collections;

/**
 * Custom UserDetails implementation holding the underlying User domain entity.
 */
@Getter
public class UserPrincipal implements UserDetails {

    private final Long id;
    private final String email;
    private final String password;
    private final Role role;
    private final boolean donorEnabled;
    private final boolean active;
    private final Collection<? extends GrantedAuthority> authorities;
    private final User user;
    private final int tokenVersion;

    public UserPrincipal(User user) {
        this.user = user;
        this.tokenVersion = user.currentTokenVersion();
        this.id = user.getId();
        this.email = user.getEmail();
        this.password = user.getPassword();
        this.role = user.getRole();
        this.donorEnabled = Boolean.TRUE.equals(user.getDonorEnabled());
        this.active = Boolean.TRUE.equals(user.getActive());
        this.authorities = Collections.singletonList(new SimpleGrantedAuthority("ROLE_" + user.getRole().name()));
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return authorities;
    }

    @Override
    public String getPassword() {
        return password;
    }

    @Override
    public String getUsername() {
        return email;
    }

    @Override
    public boolean isAccountNonExpired() {
        return true;
    }

    @Override
    public boolean isAccountNonLocked() {
        return true;
    }

    @Override
    public boolean isCredentialsNonExpired() {
        return true;
    }

    @Override
    public boolean isEnabled() {
        return active;
    }

    public int getTokenVersion() {
        return tokenVersion;
    }
}
