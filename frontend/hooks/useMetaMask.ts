"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ethers } from "ethers";

export function useMetaMask() {
  const [provider, setProvider] = useState<ethers.Eip1193Provider | undefined>(undefined);
  const [chainId, setChainId] = useState<number | undefined>(undefined);
  const [accounts, setAccounts] = useState<string[] | undefined>(undefined);
  const [signer, setSigner] = useState<ethers.JsonRpcSigner | undefined>(undefined);
  const [readonlyProvider, setReadonlyProvider] = useState<ethers.ContractRunner | undefined>(undefined);

  const tunePolling = (w: any) => {
    try {
      if (typeof w?.pollingInterval === "number") {
        w.pollingInterval = Math.max(8000, w.pollingInterval);
      }
    } catch {}
  };

  const connect = useCallback(async () => {
    if (!window.ethereum) throw new Error("MetaMask 未安装");
    const p = window.ethereum as ethers.Eip1193Provider;
    await p.request?.({ method: "eth_requestAccounts" });
    setProvider(p);
    const w = new ethers.BrowserProvider(p);
    tunePolling(w as any);
    const s = await w.getSigner();
    setSigner(s);
    const n = await w.getNetwork();
    setChainId(Number(n.chainId));
    setAccounts([await s.getAddress()]);
    setReadonlyProvider(w);
  }, []);

  useEffect(() => {
    if (!window.ethereum) return;
    const p = window.ethereum as ethers.Eip1193Provider & { on?: any; removeListener?: any };

    (async () => {
      try {
        setProvider(p);
        const w = new ethers.BrowserProvider(p);
        tunePolling(w as any);
        setReadonlyProvider(w);
        const accs = (await p.request?.({ method: "eth_accounts" })) as string[] | undefined;
        const n = await w.getNetwork();
        setChainId(Number(n.chainId));
        if (accs && accs.length > 0) {
          setAccounts(accs);
          const s = await w.getSigner();
          setSigner(s);
        } else {
          setAccounts([]);
          setSigner(undefined);
        }
      } catch {}
    })();

    const onChain = (cid: string) => setChainId(parseInt(cid, 16));
    const onAccounts = async (accs: string[]) => {
      setAccounts(accs);
      try {
        const w = new ethers.BrowserProvider(p);
        tunePolling(w as any);
        setReadonlyProvider(w);
        if (accs && accs.length > 0) {
          const s = await w.getSigner();
          setSigner(s);
        } else {
          setSigner(undefined);
        }
      } catch {}
    };
    p.on?.("chainChanged", onChain);
    p.on?.("accountsChanged", onAccounts);
    return () => {
      p.removeListener?.("chainChanged", onChain);
      p.removeListener?.("accountsChanged", onAccounts);
    };
  }, []);

  return { provider, chainId, accounts, connect, signer, readonlyProvider } as const;
}

declare global {
  interface Window {
    ethereum?: any;
  }
}


