import { spawn } from "node:child_process";

const port = "4173";
const origin = `http://127.0.0.1:${port}`;
const server = spawn("./node_modules/.bin/next", ["start", "-p", port], {
  env: { ...process.env, NODE_ENV: "production" },
  stdio: ["ignore", "pipe", "pipe"],
});

let logs = "";
server.stdout.on("data", (chunk) => { logs += chunk; });
server.stderr.on("data", (chunk) => { logs += chunk; });

async function waitForServer() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(origin);
      if (response.ok) return;
    } catch {
      // The built server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Built server did not become ready.
${logs}`);
}

function inspectResponse(response, html, { expectUpgrade }) {
  const policy = response.headers.get("content-security-policy");
  if (!policy) throw new Error("Missing Content-Security-Policy header.");

  const nonce = policy.match(/'nonce-([^']+)'/u)?.[1];
  if (!nonce) throw new Error(`CSP did not contain a nonce: ${policy}`);
  if (policy.includes("'unsafe-eval'")) throw new Error("Production CSP allows unsafe-eval.");

  const upgrades = policy.includes("upgrade-insecure-requests");
  if (upgrades !== expectUpgrade) {
    throw new Error(
      `upgrade-insecure-requests was ${upgrades ? "present" : "absent"}; expected ${expectUpgrade ? "present" : "absent"}.
${policy}`,
    );
  }

  const scripts = html.match(/<script\b[^>]*>/gu) ?? [];
  if (scripts.length === 0) throw new Error("Rendered document contained no scripts to inspect.");
  const missingNonce = scripts.find((script) => !script.includes(`nonce="${nonce}"`));
  if (missingNonce) throw new Error(`Rendered script did not carry the CSP nonce: ${missingNonce}`);

  if (response.headers.get("strict-transport-security") !== "max-age=63072000; includeSubDomains") {
    throw new Error("HSTS header did not exactly match policy.");
  }
  if (response.headers.get("x-frame-options") !== "DENY") throw new Error("Missing X-Frame-Options DENY.");
  if (response.headers.get("cross-origin-opener-policy") !== "same-origin") {
    throw new Error("Missing Cross-Origin-Opener-Policy same-origin.");
  }
  if (response.headers.get("x-content-type-options") !== "nosniff") throw new Error("Missing nosniff header.");

  return nonce;
}

try {
  await waitForServer();

  const firstResponse = await fetch(origin);
  const firstNonce = inspectResponse(firstResponse, await firstResponse.text(), {
    expectUpgrade: false,
  });

  const secondResponse = await fetch(origin);
  const secondNonce = inspectResponse(secondResponse, await secondResponse.text(), {
    expectUpgrade: false,
  });
  if (firstNonce === secondNonce) throw new Error("Two document requests reused the same CSP nonce.");

  const forwardedHttpsResponse = await fetch(origin, {
    headers: { "x-forwarded-proto": "https" },
  });
  inspectResponse(
    forwardedHttpsResponse,
    await forwardedHttpsResponse.text(),
    { expectUpgrade: true },
  );

  console.log("Built-server security headers, transport policy, and per-request nonces verified.");
} finally {
  server.kill("SIGTERM");
}
