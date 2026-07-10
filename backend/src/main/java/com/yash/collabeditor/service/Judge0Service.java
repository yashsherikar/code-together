package com.yash.collabeditor.service;

import com.yash.collabeditor.dto.RunResult;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Map;

/**
 * Executes user-submitted code via Judge0 (https://judge0.com).
 *
 * We deliberately do NOT execute arbitrary code ourselves — Judge0 runs
 * submissions in its own sandboxed, resource-limited containers. This
 * service is just a thin proxy so the frontend never talks to Judge0 directly.
 *
 * By default this points at Judge0's free public instance (ce.judge0.com),
 * which requires no signup or API key. It's rate-limited for fair use — if
 * you outgrow it, set JUDGE0_API_KEY (+ JUDGE0_BASE_URL) to point at a
 * RapidAPI-hosted or self-hosted Judge0 instance instead.
 */
@Service
@Slf4j
public class Judge0Service {

    private final RestTemplate restTemplate;

    @Value("${judge0.base-url}")
    private String baseUrl;

    @Value("${judge0.api-key}")
    private String apiKey;

    @Value("${judge0.api-host}")
    private String apiHost;

    public Judge0Service(RestTemplate restTemplate) {
        this.restTemplate = restTemplate;
    }

    /** Languages we allow execution for, mapped to Judge0 CE's language IDs. */
    private static final Map<String, Integer> LANGUAGE_IDS = Map.of(
            "javascript", 63,
            "typescript", 74,
            "python", 71,
            "java", 62,
            "cpp", 54,
            "csharp", 51,
            "go", 60
    );

    public boolean isExecutable(String language) {
        return LANGUAGE_IDS.containsKey(language);
    }

    public RunResult run(String language, String code, String stdin, String triggeredBy) {
        Integer languageId = LANGUAGE_IDS.get(language);
        if (languageId == null) {
            throw new IllegalArgumentException("Running code in '" + language + "' isn't supported.");
        }

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        // Only attach RapidAPI auth headers if a key is actually configured — the
        // default free public instance (ce.judge0.com) needs no authentication at all.
        if (apiKey != null && !apiKey.isBlank()) {
            headers.set("X-RapidAPI-Key", apiKey);
            headers.set("X-RapidAPI-Host", apiHost);
        }

        Map<String, Object> body = Map.of(
                "source_code", encode(code == null ? "" : code),
                "language_id", languageId,
                "stdin", encode(stdin == null ? "" : stdin)
        );

        HttpEntity<Map<String, Object>> request = new HttpEntity<>(body, headers);
        String url = baseUrl + "/submissions?base64_encoded=true&wait=true&fields=*";

        try {
            @SuppressWarnings("unchecked")
            Map<String, Object> response = restTemplate
                    .exchange(url, HttpMethod.POST, request, Map.class)
                    .getBody();

            if (response == null) {
                throw new IllegalStateException("Judge0 returned an empty response.");
            }

            @SuppressWarnings("unchecked")
            Map<String, Object> status = (Map<String, Object>) response.get("status");
            String statusDescription = status != null ? String.valueOf(status.get("description")) : "Unknown";

            return new RunResult(
                    statusDescription,
                    decode((String) response.get("stdout")),
                    decode((String) response.get("stderr")),
                    decode((String) response.get("compile_output")),
                    response.get("time") != null ? String.valueOf(response.get("time")) : null,
                    response.get("memory") != null ? String.valueOf(response.get("memory")) : null,
                    triggeredBy
            );
        } catch (Exception e) {
            log.warn("Judge0 execution failed: {}", e.getMessage());
            throw new IllegalStateException("Couldn't run the code right now. Try again in a moment.", e);
        }
    }

    private String encode(String value) {
        if (value == null) return null;
        return Base64.getEncoder().encodeToString(value.getBytes(StandardCharsets.UTF_8));
    }

    private String decode(String base64Value) {
        if (base64Value == null) return null;
        return new String(Base64.getDecoder().decode(base64Value), StandardCharsets.UTF_8);
    }
}
