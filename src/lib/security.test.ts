import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildContentSecurityPolicy,
  buildSecurityHeaders,
  resolveRuntimeEnvironment,
  SECURITY_HEADER_NAMES,
} from "./security";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("security headers", () => {
  it("builds a strict production nonce-bound CSP for HTTPS", () => {
    const policy = buildContentSecurityPolicy("test-nonce", "production", true);
    expect(policy).toContain("default-src 'self'");
    expect(policy).toContain("script-src 'self' 'nonce-test-nonce' 'strict-dynamic'");
    expect(policy).toContain("style-src 'self' 'nonce-test-nonce'");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("upgrade-insecure-requests");
    expect(policy).not.toContain("'unsafe-eval'");
    expect(policy).not.toContain("'unsafe-inline'");
  });

  it("allows eval only for development and upgrades only secure production requests", () => {
    const development = buildContentSecurityPolicy("nonce", "development", false);
    const plainProduction = buildContentSecurityPolicy("nonce", "production", false);
    const test = buildContentSecurityPolicy("nonce", "test", true);

    expect(development).toContain("'unsafe-eval'");
    expect(development).not.toContain("upgrade-insecure-requests");
    expect(plainProduction).not.toContain("'unsafe-eval'");
    expect(plainProduction).not.toContain("upgrade-insecure-requests");
    expect(test).not.toContain("'unsafe-eval'");
    expect(test).not.toContain("upgrade-insecure-requests");
  });

  it("treats a genuinely missing NODE_ENV as production and rejects unknown values", () => {
    vi.stubEnv("NODE_ENV", undefined);

    expect(process.env.NODE_ENV).toBeUndefined();
    expect(resolveRuntimeEnvironment(process.env.NODE_ENV)).toBe("production");

    const securePolicy = buildContentSecurityPolicy(
      "nonce",
      process.env.NODE_ENV,
      true,
    );
    expect(securePolicy).toContain("upgrade-insecure-requests");
    expect(securePolicy).not.toContain("'unsafe-eval'");

    expect(() => resolveRuntimeEnvironment("preview")).toThrow(/Unsupported NODE_ENV/u);
  });

  it("rejects an unsafe nonce", () => {
    expect(() => buildContentSecurityPolicy("bad nonce", "production")).toThrow();
    expect(() => buildContentSecurityPolicy("'; script-src *", "production")).toThrow();
  });

  it("returns exact defense-in-depth headers without preload enrollment", () => {
    const headers = new Map(buildSecurityHeaders("nonce", "production", true));
    expect(headers.get(SECURITY_HEADER_NAMES.contentTypeOptions)).toBe("nosniff");
    expect(headers.get(SECURITY_HEADER_NAMES.frameOptions)).toBe("DENY");
    expect(headers.get(SECURITY_HEADER_NAMES.crossOriginOpenerPolicy)).toBe("same-origin");
    expect(headers.get(SECURITY_HEADER_NAMES.strictTransportSecurity)).toBe(
      "max-age=63072000; includeSubDomains",
    );
  });
});
