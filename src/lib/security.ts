export type RuntimeEnvironment = "development" | "production" | "test";

export const SECURITY_HEADER_NAMES = {
  contentSecurityPolicy: "Content-Security-Policy",
  contentTypeOptions: "X-Content-Type-Options",
  frameOptions: "X-Frame-Options",
  referrerPolicy: "Referrer-Policy",
  permissionsPolicy: "Permissions-Policy",
  strictTransportSecurity: "Strict-Transport-Security",
  crossOriginOpenerPolicy: "Cross-Origin-Opener-Policy",
  crossOriginResourcePolicy: "Cross-Origin-Resource-Policy",
  originAgentCluster: "Origin-Agent-Cluster",
} as const;

export function resolveRuntimeEnvironment(
  value: string | undefined,
): RuntimeEnvironment {
  if (value === undefined) return "production";
  if (value === "development" || value === "production" || value === "test") {
    return value;
  }
  throw new Error(`Unsupported NODE_ENV value: ${value}`);
}

export function buildContentSecurityPolicy(
  nonce: string,
  environmentValue: string | undefined = process.env.NODE_ENV,
  isSecureRequest = false,
): string {
  if (!nonce || /[;'\s]/u.test(nonce)) {
    throw new Error("A non-empty, token-safe CSP nonce is required.");
  }

  const environment = resolveRuntimeEnvironment(environmentValue);
  const scriptSources = [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
    ...(environment === "development" ? ["'unsafe-eval'"] : []),
  ];

  const directives = [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    `script-src ${scriptSources.join(" ")}`,
    "script-src-attr 'none'",
    `style-src 'self' 'nonce-${nonce}'`,
    "style-src-attr 'none'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "connect-src 'self'",
    "media-src 'self' blob:",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "frame-src 'none'",
  ];

  if (environment === "production" && isSecureRequest) {
    directives.push("upgrade-insecure-requests");
  }
  return directives.join("; ");
}

export function buildSecurityHeaders(
  nonce: string,
  environmentValue: string | undefined = process.env.NODE_ENV,
  isSecureRequest = false,
): ReadonlyArray<readonly [string, string]> {
  return [
    [SECURITY_HEADER_NAMES.contentSecurityPolicy, buildContentSecurityPolicy(nonce, environmentValue, isSecureRequest)],
    [SECURITY_HEADER_NAMES.contentTypeOptions, "nosniff"],
    [SECURITY_HEADER_NAMES.frameOptions, "DENY"],
    [SECURITY_HEADER_NAMES.referrerPolicy, "strict-origin-when-cross-origin"],
    [SECURITY_HEADER_NAMES.permissionsPolicy, "accelerometer=(), autoplay=(), camera=(), display-capture=(), encrypted-media=(), fullscreen=(self), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), picture-in-picture=(), publickey-credentials-get=(self), screen-wake-lock=(), usb=(), web-share=(self)"],
    [SECURITY_HEADER_NAMES.strictTransportSecurity, "max-age=63072000; includeSubDomains"],
    [SECURITY_HEADER_NAMES.crossOriginOpenerPolicy, "same-origin"],
    [SECURITY_HEADER_NAMES.crossOriginResourcePolicy, "same-origin"],
    [SECURITY_HEADER_NAMES.originAgentCluster, "?1"],
  ];
}
