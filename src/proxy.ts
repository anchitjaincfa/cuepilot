import { NextRequest, NextResponse } from "next/server";

import {
  buildSecurityHeaders,
  SECURITY_HEADER_NAMES,
} from "@/lib/security";

function createNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

function isSecureTransport(request: NextRequest): boolean {
  const forwardedProtocol = request.headers
    .get("x-forwarded-proto")
    ?.split(",", 1)[0]
    ?.trim()
    .toLowerCase();
  const protocol = forwardedProtocol ?? request.nextUrl.protocol.replace(":", "").toLowerCase();

  if (protocol === "https") return true;
  if (protocol === "http") return false;
  throw new Error(`Unsupported request protocol: ${protocol}`);
}

export function proxy(request: NextRequest): NextResponse {
  const nonce = createNonce();
  const securityHeaders = buildSecurityHeaders(
    nonce,
    process.env.NODE_ENV,
    isSecureTransport(request),
  );
  const contentSecurityPolicy = securityHeaders.find(
    ([name]) => name === SECURITY_HEADER_NAMES.contentSecurityPolicy,
  )?.[1];

  if (!contentSecurityPolicy) {
    throw new Error("Content Security Policy header was not generated.");
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set(SECURITY_HEADER_NAMES.contentSecurityPolicy, contentSecurityPolicy);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  for (const [name, value] of securityHeaders) response.headers.set(name, value);
  return response;
}

export const config = {
  matcher: [{
    source: "/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
    missing: [
      { type: "header", key: "next-router-prefetch" },
      { type: "header", key: "purpose", value: "prefetch" },
    ],
  }],
};
