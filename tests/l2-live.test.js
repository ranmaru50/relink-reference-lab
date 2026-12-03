// @vitest-environment node
import { readFile } from "node:fs/promises";
import { expect, it } from "vitest";
import { ResolverL2Verifier } from "../public/runtime-loader.js";

const path = process.env.RELINK_LAB_L2_CI_CONFIG;
it.skipIf(!path)("verifies the CI Resolver's signed statement using the pinned Runtime release", async () => {
  const { resolverService, maxAuthorityAgeSeconds, trustAnchorBinding } = JSON.parse(await readFile(path, "utf8"));
  expect(resolverService).toBe("https://resolver.relink.test/relink");
  const verifier = new ResolverL2Verifier({
    trustAnchorBindings: [trustAnchorBinding],
    now: () => Math.floor(Date.now() / 1000),
    maxAuthorityAgeSeconds,
  });
  expect(await verifier.verify({
    resolverService,
    anchorId: trustAnchorBinding.anchorId,
    verificationMode: "statement-only",
  })).toMatchObject({
    verdict: "VERIFIED",
    verificationMode: "statement-only",
    descriptionLocation: "https://lab.relink.test/arxml/pico2w.arxml",
  });
});
