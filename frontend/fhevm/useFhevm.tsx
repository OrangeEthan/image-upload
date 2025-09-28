"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ethers } from "ethers";
import { loadRelayerSDK, isRelayerLoaded } from "./internal/RelayerSDKLoader";
import { publicKeyStorageGet, publicKeyStorageSet } from "./internal/PublicKeyStorage";

export type FhevmInstance = any;

export type FhevmGoState = "idle" | "loading" | "ready" | "error";

export function useFhevm(params: { provider: string | ethers.Eip1193Provider | undefined; chainId: number | undefined; enabled?: boolean; }) {
  const { provider, chainId, enabled = true } = params;
  const [instance, setInstance] = useState<FhevmInstance | undefined>(undefined);
  const [status, setStatus] = useState<FhevmGoState>("idle");
  const [error, setError] = useState<Error | undefined>(undefined);

  const refresh = useCallback(() => {
    setInstance(undefined);
    setStatus("idle");
    setError(undefined);
  }, []);

  useEffect(() => {
    let aborted = false;
    async function go() {
      try {
        if (!enabled || !provider || !chainId) return;
        // 仅在 Sepolia 上初始化 FHEVM（Relayer/KMS 目前仅支持）
        if (chainId !== 11155111) {
          setInstance(undefined);
          setStatus("idle");
          return;
        }
        setStatus("loading");
        if (!isRelayerLoaded()) await loadRelayerSDK();
        const relayerSDK = (window as any).relayerSDK;
        if (!relayerSDK.__initialized__) {
          const ok = await relayerSDK.initSDK();
          relayerSDK.__initialized__ = ok;
          if (!ok) throw new Error("initSDK failed");
        }

        let config = relayerSDK.SepoliaConfig; // 与 ZamaDemo 保持一致的默认配置入口
        const acl = config.aclContractAddress;
        const pub = await publicKeyStorageGet(acl);
        config = { ...config, network: provider, publicKey: pub.publicKey, publicParams: pub.publicParams };
        const inst = await relayerSDK.createInstance(config);
        await publicKeyStorageSet(acl, inst.getPublicKey(), inst.getPublicParams(2048));
        if (aborted) return;
        setInstance(inst);
        setStatus("ready");
      } catch (e: any) {
        if (aborted) return;
        setError(e);
        setStatus("error");
      }
    }
    go();
    return () => { aborted = true; };
  }, [provider, chainId, enabled]);

  return { instance, status, error, refresh } as const;
}


