// public/l2.js
// 独立設定を使う読み取り専用の Resolver L2 プレビュー。
import { createL2Verifier } from "./l2-verifier.js";

const status = document.querySelector("#l2-result");
const mode = document.querySelector("#l2-mode");
const verify = document.querySelector("#l2-verify");
// Keep in-memory rollback tracking for this page; reload to read updated operator configuration.
let configuredVerifier;

async function loadConfig() {
  // Trust comes only from this fixed Lab URL, never from a Resolver response or query parameter.
  const response = await fetch(new URL("./l2-config.json", import.meta.url), {
    mode: "same-origin", redirect: "error", cache: "no-store", credentials: "omit",
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("L2 config could not be loaded");
  return response;
}

verify.addEventListener("click", async () => {
  verify.disabled = true;
  const verificationMode = mode.value;
  status.textContent = "検証中 / Verifying…";
  try {
    if (!configuredVerifier) {
      const response = await loadConfig();
      if (!response) {
        status.textContent = "UNVERIFIED · L2 は未設定です / L2 is not configured.";
        return;
      }
      try {
        configuredVerifier = createL2Verifier(await response.json());
      } catch {
        status.textContent = "UNVERIFIED · L2 設定が不正です / Invalid L2 configuration.";
        return;
      }
    }
    const { verifier, resolverService, anchorId } = configuredVerifier;
    const result = await verifier.verify({ resolverService, anchorId, verificationMode });
    const transport = result.transport;
    const detail = "phase" in result ? result.reason
      : [transport?.endpoint, transport?.reason, transport?.status].filter(Boolean).join(" ");
    status.textContent = [result.verdict, result.verificationMode, detail].filter(Boolean).join(" · ");
  } catch {
    status.textContent = "UNVERIFIED · L2 の通信または検証に失敗しました / L2 connection or verification failed.";
  } finally {
    verify.disabled = false;
  }
});
