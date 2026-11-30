# Security baseline

## Browser policy

Middleware creates a cryptographically random nonce per document request and supplies it to both Next.js and the Content Security Policy. The policy denies plugins, framing, inline handlers, arbitrary connections, and untrusted script/style sources. Additional headers provide MIME-sniffing protection, clickjacking defense, strict referrer behavior, feature restrictions, cross-origin boundaries, and HSTS.

## Data boundary

This milestone has no API that accepts audio. Future analysis defaults to browser-local execution. Logs and analytics must never contain audio, filenames, routine names, or derived audio profiles.

## Rule integrity

Rule packs must be schema-validated, immutable after publication, and carry source, effective, and verification dates. Results are guidance, not a guarantee of competition acceptance.
