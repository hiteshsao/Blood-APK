package com.lifedrop.util;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

import static org.junit.jupiter.api.Assertions.assertEquals;

class ClientIpResolverUnitTest {

    private static MockHttpServletRequest request(String remoteAddr, String xff) {
        MockHttpServletRequest r = new MockHttpServletRequest();
        r.setRemoteAddr(remoteAddr);
        if (xff != null) {
            r.addHeader("X-Forwarded-For", xff);
        }
        return r;
    }

    @Test
    @DisplayName("No proxy header: the socket address is used")
    void noHeaderUsesRemoteAddr() {
        assertEquals("10.0.0.5", new ClientIpResolver(1).resolve(request("10.0.0.5", null)));
    }

    @Test
    @DisplayName("One trusted proxy: the entry it appended (rightmost) is the client")
    void oneHopTakesRightmost() {
        assertEquals("49.36.1.2", new ClientIpResolver(1).resolve(request("10.0.0.5", "49.36.1.2")));
    }

    @Test
    @DisplayName("Spoofing: fake entries the client adds on the left are ignored")
    void spoofedLeftEntriesAreIgnored() {
        ClientIpResolver resolver = new ClientIpResolver(1);
        assertEquals("49.36.1.2", resolver.resolve(request("10.0.0.5", "1.1.1.1, 2.2.2.2, 49.36.1.2")));
        assertEquals("49.36.1.2", resolver.resolve(request("10.0.0.5", "9.9.9.9, 49.36.1.2")));
    }

    @Test
    @DisplayName("Two trusted proxies: the second entry from the right is the client")
    void twoHops() {
        assertEquals("49.36.1.2", new ClientIpResolver(2).resolve(request("10.0.0.5", "6.6.6.6, 49.36.1.2, 172.70.1.1")));
    }

    @Test
    @DisplayName("Fewer entries than hops: falls back to the leftmost entry")
    void fewerEntriesThanHops() {
        assertEquals("49.36.1.2", new ClientIpResolver(2).resolve(request("10.0.0.5", "49.36.1.2")));
    }

    @Test
    @DisplayName("Zero hops (no proxy in front): the header is ignored completely")
    void zeroHopsIgnoresHeader() {
        assertEquals("10.0.0.5", new ClientIpResolver(0).resolve(request("10.0.0.5", "1.1.1.1")));
    }

    @Test
    @DisplayName("Null request: loopback")
    void nullRequest() {
        assertEquals("127.0.0.1", new ClientIpResolver(1).resolve(null));
    }
}
