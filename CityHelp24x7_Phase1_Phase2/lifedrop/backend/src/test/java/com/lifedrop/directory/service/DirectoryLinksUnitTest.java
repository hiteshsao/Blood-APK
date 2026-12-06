package com.lifedrop.directory.service;

import com.lifedrop.exception.BadRequestException;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class DirectoryLinksUnitTest {

    @Test
    void instagramAcceptsHandleAtSignAndLinks() {
        assertThat(DirectoryService.instagramOrNull("raigarh_sweets")).isEqualTo("raigarh_sweets");
        assertThat(DirectoryService.instagramOrNull(" @raigarh.sweets ")).isEqualTo("raigarh.sweets");
        assertThat(DirectoryService.instagramOrNull("https://www.instagram.com/raigarh_sweets/?igsh=abc")).isEqualTo("raigarh_sweets");
        assertThat(DirectoryService.instagramOrNull("instagram.com/shop1")).isEqualTo("shop1");
        assertThat(DirectoryService.instagramOrNull("  ")).isNull();
    }

    @Test
    void instagramRejectsJunk() {
        assertThatThrownBy(() -> DirectoryService.instagramOrNull("https://evil.com/x")).isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> DirectoryService.instagramOrNull("my shop")).isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> DirectoryService.instagramOrNull(".shop")).isInstanceOf(BadRequestException.class);
    }

    @Test
    void websiteAddsHttpsAndRejectsBadValues() {
        assertThat(DirectoryService.websiteOrNull("www.shop.com")).isEqualTo("https://www.shop.com");
        assertThat(DirectoryService.websiteOrNull("http://shop.in/menu")).isEqualTo("http://shop.in/menu");
        assertThat(DirectoryService.websiteOrNull("")).isNull();
        assertThatThrownBy(() -> DirectoryService.websiteOrNull("javascript:alert(1)")).isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> DirectoryService.websiteOrNull("shop")).isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> DirectoryService.websiteOrNull("https://user@shop.com")).isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> DirectoryService.websiteOrNull("my shop.com")).isInstanceOf(BadRequestException.class);
    }
}
