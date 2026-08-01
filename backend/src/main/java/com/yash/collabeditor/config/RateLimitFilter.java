package com.yash.collabeditor.config;

import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.lang.NonNull;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Function;

/**
 * Simple per-IP rate limiting using the token-bucket algorithm (Bucket4j).
 * In-memory only — fine for a single backend instance. If this app ever
 * scales to multiple instances, swap the bucket storage for Bucket4j's
 * Redis/Hazelcast integration so limits are shared across nodes.
 *
 * Three tiers, tightest first:
 *  - /api/auth/**      : brute-force protection on login/register
 *  - /api/rooms/{}/run : code execution is the most expensive operation
 *  - everything else   : generous general-purpose limit
 */
@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private final Map<String, Bucket> authBuckets = new ConcurrentHashMap<>();
    private final Map<String, Bucket> runBuckets = new ConcurrentHashMap<>();
    private final Map<String, Bucket> generalBuckets = new ConcurrentHashMap<>();

    @Value("${rate-limit.auth.capacity}")
    private int authCapacity;
    @Value("${rate-limit.auth.refill-per-minute}")
    private int authRefill;

    @Value("${rate-limit.run.capacity}")
    private int runCapacity;
    @Value("${rate-limit.run.refill-per-minute}")
    private int runRefill;

    @Value("${rate-limit.general.capacity}")
    private int generalCapacity;
    @Value("${rate-limit.general.refill-per-minute}")
    private int generalRefill;

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain
    ) throws ServletException, IOException {

        String path = request.getRequestURI();
        String clientIp = resolveClientIp(request);

        Bucket bucket = selectBucket(path, clientIp);

        if (bucket.tryConsume(1)) {
            filterChain.doFilter(request, response);
        } else {
            response.setStatus(429); // 429 Too Many Requests
            response.setContentType("application/json");
            response.getWriter().write("{\"error\":\"Too many requests. Please slow down and try again shortly.\"}");
        }
    }

    private Bucket selectBucket(String path, String clientIp) {
        if (path.startsWith("/api/auth/")) {
            return resolve(authBuckets, clientIp, authCapacity, authRefill);
        }
        if (path.matches("/api/rooms/[^/]+/run")) {
            return resolve(runBuckets, clientIp, runCapacity, runRefill);
        }
        return resolve(generalBuckets, clientIp, generalCapacity, generalRefill);
    }

    private Bucket resolve(Map<String, Bucket> cache, String key, int capacity, int refillPerMinute) {
        Function<String, Bucket> factory = k -> Bucket.builder()
                .addLimit(Bandwidth.builder()
                        .capacity(capacity)
                        .refillGreedy(refillPerMinute, Duration.ofMinutes(1))
                        .build())
                .build();
        return cache.computeIfAbsent(key, factory);
    }

    private String resolveClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }

    @Override
    protected boolean shouldNotFilter(@NonNull HttpServletRequest request) {
        // WebSocket traffic is its own thing — don't rate-limit the handshake here.
        return request.getRequestURI().startsWith("/ws");
    }
}
