// public/l2-verifier.js
// プレビュー画面と結合テストで同じ検証器設定を使う。
import { ResolverL2Verifier } from "./runtime-loader.js";

export function createL2Verifier(config) {
  const { resolverService, trustAnchorBinding, maxAuthorityAgeSeconds } = config ?? {};
  if (typeof resolverService !== "string" ||
      !trustAnchorBinding || typeof trustAnchorBinding !== "object" || Array.isArray(trustAnchorBinding) ||
      typeof trustAnchorBinding.anchorId !== "string" || !trustAnchorBinding.anchorId.trim() ||
      !Number.isSafeInteger(maxAuthorityAgeSeconds) || maxAuthorityAgeSeconds <= 0) {
    throw new Error("invalid L2 config");
  }
  const service = new URL(resolverService);
  if (service.protocol !== "https:" || service.username || service.password || service.search || service.hash) {
    throw new Error("invalid Resolver URL");
  }
  const verifier = new ResolverL2Verifier({
    trustAnchorBindings: [trustAnchorBinding],
    now: () => Math.floor(Date.now() / 1000),
    maxAuthorityAgeSeconds,
    resourceNetworkPolicy: { permits: url => url.origin === service.origin },
  });
  return { verifier, resolverService, anchorId: trustAnchorBinding.anchorId };
}
