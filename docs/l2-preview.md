# Resolver L2 preview in Reference Lab

The integrated bootstrap pins Resolver v0.1.0-alpha.1 (commit
26b05a9162f72f99c585b4e67050098d4ba3bf5e) and verifies the Web Runtime
v0.3.0 release asset before installing it. The Pico page remains an L1/Draft 5
consumer. The separate /l2.html page only verifies signed Resolver data.

To opt in, the operator first provisions a different, signed Anchor at the
Resolver and publishes a public-only l2-config.json next to l2.html on the Lab
origin. Use independently distributed trust material and a current checkpoint,
not a public Resolver response; never put a secret key or admin credentials
in this file. The Lab treats a missing configuration as unverified and makes
no Resolver request. Use HTTPS and permit the Lab origin in Resolver CORS policy.

The JSON contains resolverService (the HTTPS service base including /relink),
maxAuthorityAgeSeconds (e.g. 300, according to the issuer's policy), and
trustAnchorBinding (see the [Runtime API reference](https://github.com/ranmaru50/relink-web-runtime/blob/v0.3.0/docs/api.md#experimental-resolver-l2-verification)).
When reloading the page, use a current operator-supplied checkpoint; in-memory
rollback tracking is not a substitute for provisioning a fresh trusted lower bound.

The statement-only mode verifies signed data without accessing AR-XML. The
l1-bound mode also requires the original 303 Location; standard browser Fetch
normally hides it, so the result is UNVERIFIED without a fallback. No button
on this page invokes a Capability or triggers a device command.

## Deployment acceptance

The pinned Resolver already sends `Access-Control-Allow-Origin: *` on public responses. `setup-linux.sh` does not add a CORS override and regenerates its managed VirtualHost on rerun. If deployment policy limits L2 responses to the Lab HTTPS origin, use operator-managed settings to replace the existing header, not append another one. After a rerun, confirm the response has exactly one header with the intended value. CORS is not authorization.

Before public rollout, use a real browser and inspect its network log:

1. With independent trust settings and a dedicated signed Anchor, `statement-only` is `VERIFIED`.
2. If `l1-bound` cannot observe the original 303 Location, it stays `UNVERIFIED` without falling back.
3. Without operator configuration, it stays `UNVERIFIED` and makes no Resolver requests.
4. No case fetches AR-XML or invokes a Capability; the existing L1 temperature display still works.

Normal `pnpm test` skips the two live cases when the isolated HTTPS configuration
is absent. The Linux CI job requires them. The signed CI statement uses a
test-only URL unrelated to any physical device; it does not authenticate a
device or verify a Description.
