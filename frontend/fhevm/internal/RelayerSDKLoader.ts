const SDK_CDN_URL = "https://cdn.zama.ai/relayer-sdk-js/0.2.0/relayer-sdk-js.umd.cjs";

export function isRelayerLoaded(): boolean {
  return typeof window !== "undefined" && !!(window as any).relayerSDK;
}

export async function loadRelayerSDK(): Promise<void> {
  if (typeof window === "undefined") throw new Error("Relayer can only be loaded in browser");
  if (isRelayerLoaded()) return;
  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector(`script[src="${SDK_CDN_URL}"]`);
    if (existing) {
      if (!isRelayerLoaded()) reject(new Error("Relayer SDK object not available"));
      resolve();
      return;
    }
    const s = document.createElement("script");
    s.src = SDK_CDN_URL;
    s.async = true;
    s.onload = () => {
      if (!isRelayerLoaded()) {
        reject(new Error("Relayer SDK window object invalid"));
        return;
      }
      resolve();
    };
    s.onerror = () => reject(new Error("Failed to load Relayer SDK"));
    document.head.appendChild(s);
  });
}


