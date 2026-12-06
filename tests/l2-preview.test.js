import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { verifier, ctor } = vi.hoisted(() => ({
  verifier: vi.fn(),
  ctor: vi.fn(),
}));
vi.mock("../public/runtime-loader.js", () => ({ ResolverL2Verifier: ctor }));

describe("independent Lab L2 preview", () => {
  const anchorId = "550e8400-e29b-41d4-a716-446655440099";
  const resolverService = "https://resolver.example/relink";
  beforeEach(() => {
    vi.resetModules();
    vi.resetAllMocks();
    ctor.mockImplementation(function () { this.verify = verifier; });
    document.body.innerHTML = '<button id="l2-verify"></button><select id="l2-mode"><option>statement-only</option><option>l1-bound</option></select><pre id="l2-result"></pre>';
  });

  afterEach(() => vi.restoreAllMocks());

  it("only requests a policy-provisioned verification after a click, and does not downgrade", async () => {
    const config = { resolverService, trustAnchorBinding: { anchorId }, maxAuthorityAgeSeconds: 300 };
    const fetcher = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(config)));
    verifier.mockResolvedValue({ verdict: "UNVERIFIED", verificationMode: "l1-bound", phase: 11, reason: "l1-location-unobservable" });
    await import("../public/l2.js");
    expect(fetcher).not.toHaveBeenCalled();
    document.querySelector("#l2-mode").value = "l1-bound";
    document.querySelector("#l2-verify").click();
    await vi.waitFor(() => expect(document.querySelector("#l2-result").textContent).toContain("UNVERIFIED · l1-bound"));
    expect(verifier).toHaveBeenCalledExactlyOnceWith({ anchorId, resolverService, verificationMode: "l1-bound" });
    expect(fetcher).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ pathname: expect.stringMatching(/\/l2-config\.json$/) }), {
      mode: "same-origin", redirect: "error", cache: "no-store", credentials: "omit",
    });
    const { resourceNetworkPolicy } = ctor.mock.calls[0][0];
    expect(resourceNetworkPolicy.permits(new URL(resolverService))).toBe(true);
    expect(resourceNetworkPolicy.permits(new URL("https://lab.example/"))).toBe(false);
  });

  it("does not contact a Resolver when the operator has not configured L2", async () => {
    const fetcher = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 404 }));
    await import("../public/l2.js");
    document.querySelector("#l2-verify").click();
    await vi.waitFor(() => expect(document.querySelector("#l2-result").textContent).toContain("UNVERIFIED"));
    expect(ctor).not.toHaveBeenCalled();
    expect(verifier).not.toHaveBeenCalled();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it.each([
    { resolverService: "http://resolver.example/relink" },
    { resolverService: "https://resolver.example/relink?l=2" },
    { resolverService: "https://user@resolver.example/relink" },
    { maxAuthorityAgeSeconds: 0 },
    { trustAnchorBinding: [] },
    { trustAnchorBinding: { anchorId: " " } },
  ])("stops before creating a verifier for invalid config %j", async (overrides) => {
    const config = { resolverService, trustAnchorBinding: { anchorId }, maxAuthorityAgeSeconds: 300, ...overrides };
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(config)));
    await import("../public/l2.js");
    document.querySelector("#l2-verify").click();
    await vi.waitFor(() => expect(document.querySelector("#l2-result").textContent).toContain("Invalid L2 configuration"));
    expect(ctor).not.toHaveBeenCalled();
  });

  it("renders the verifier verdict even when optional transport detail is absent", async () => {
    const config = { resolverService, trustAnchorBinding: { anchorId }, maxAuthorityAgeSeconds: 300 };
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(config)));
    verifier.mockResolvedValue({ verdict: "VERIFIED", verificationMode: "statement-only", transport: null });
    await import("../public/l2.js");
    document.querySelector("#l2-verify").click();
    await vi.waitFor(() => expect(document.querySelector("#l2-result").textContent).toBe("VERIFIED · statement-only"));
  });
});
