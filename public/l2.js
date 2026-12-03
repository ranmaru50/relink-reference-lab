import { ResolverL2Verifier } from "./runtime-loader.js";

const status = document.querySelector("#l2-result");
const mode = document.querySelector("#l2-mode");
const verify = document.querySelector("#l2-verify");
let configuredVerifier;

async function configuration() {
  // The operator delivers this independent trust binding through the Lab origin.
  // Never derive it from a Resolver response or accept it from a query parameter.
  const response = await fetch(new URL("./l2-config.json", import.meta.url), {
    mode: "same-origin", redirect: "error", cache: "no-store", credentials: "omit",
  });
  if (!response.ok) throw new Error("L2 config not available");
  const { resolverService, trustAnchorBinding, maxAuthorityAgeSeconds } = await response.json();
  const service = new URL(resolverService);
  if (service.protocol !== "https:" || service.username || service.password || service.search || service.hash ||
      !trustAnchorBinding || !Number.isSafeInteger(maxAuthorityAgeSeconds) || maxAuthorityAgeSeconds <= 0) {
    throw new Error("invalid L2 config");
  }
  const verifier = new ResolverL2Verifier({
    trustAnchorBindings: [trustAnchorBinding],
    now: () => Math.floor(Date.now() / 1000),
    maxAuthorityAgeSeconds,
    resourceNetworkPolicy: { permits: url => url.origin === service.origin },
  });
  return { verifier, resolverService, anchorId: trustAnchorBinding.anchorId };
}

verify.addEventListener("click", async () => {
  verify.disabled = true;
  const verificationMode = mode.value;
  status.textContent = "検証中 / Verifying…";
  try {
    configuredVerifier ??= await configuration();
    const { verifier, resolverService, anchorId } = configuredVerifier;
    const result = await verifier.verify({ resolverService, anchorId, verificationMode });
    const detail = "phase" in result ? result.reason : "transport" in result
      ? [result.transport.endpoint, result.transport.reason, result.transport.status].filter(Boolean).join(" ")
      : "";
    status.textContent = [result.verdict, result.verificationMode, detail].filter(Boolean).join(" · ");
  } catch {
    status.textContent = "UNVERIFIED · L2 設定または通信を確認してください / Check L2 configuration or connectivity.";
  } finally {
    verify.disabled = false;
  }
});
