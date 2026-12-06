// @vitest-environment node
import { readFile } from "node:fs/promises";
import { beforeAll, expect, it } from "vitest";
import { createL2Verifier } from "../public/l2-verifier.js";

const path = process.env.RELINK_LAB_L2_CI_CONFIG;
if (process.env.RELINK_LAB_REQUIRE_L2_LIVE === "1" && !path) {
  throw new Error("Set RELINK_LAB_L2_CI_CONFIG for the required HTTPS tests");
}
let config;

beforeAll(async () => {
  if (!path) return;
  config = JSON.parse(await readFile(path, "utf8"));
  expect(config.resolverService).toBe("https://resolver.relink.test/relink");
});

function verifyStatement(configuration) {
  const { verifier, resolverService, anchorId } = createL2Verifier(configuration);
  return verifier.verify({ resolverService, anchorId, verificationMode: "statement-only" });
}

it.skipIf(!path)("verifies the CI Resolver's signed statement using the preview configuration", async () => {
  expect(await verifyStatement(config)).toMatchObject({
    verdict: "VERIFIED",
    verificationMode: "statement-only",
    descriptionLocation: "https://lab.relink.test/ci-only/l2-description",
  });
});

it.skipIf(!path)("does not verify against a different operator checkpoint", async () => {
  const wrongCheckpoint = structuredClone(config);
  const checkpoint = wrongCheckpoint.trustAnchorBinding.minimumRecord;
  const digest = checkpoint.payloadSha256;
  checkpoint.payloadSha256 = (digest[0] === "0" ? "1" : "0") + digest.slice(1);
  expect(await verifyStatement(wrongCheckpoint)).toMatchObject({
    verdict: "CONFLICT",
    reason: "policy-checkpoint-conflict",
    verificationMode: "statement-only",
  });
});
