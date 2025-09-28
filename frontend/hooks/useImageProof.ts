"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ethers } from "ethers";
import { ImageProofABI } from "@/abi/ImageProofABI";
import { ImageProofAddresses } from "@/abi/ImageProofAddresses";
import { LocalStorageStringStorage } from "@/fhevm/GenericStringStorage";
import { FhevmDecryptionSignature } from "@/fhevm/FhevmDecryptionSignature";

export function useImageProof(params: {
  instance: any | undefined;
  provider: ethers.Eip1193Provider | undefined;
  chainId: number | undefined;
  signer: ethers.JsonRpcSigner | undefined;
  readonlyProvider: ethers.ContractRunner | undefined;
}) {
  const { instance, provider, chainId, signer, readonlyProvider } = params;

  const [message, setMessage] = useState<string>("");
  const [handle, setHandle] = useState<string | undefined>(undefined);
  const [clear, setClear] = useState<string | bigint | boolean | undefined>(undefined);
  const [isDecrypting, setIsDecrypting] = useState<boolean>(false);

  const info = useMemo(() => {
    if (!chainId) return undefined;
    const entry = (ImageProofAddresses as any)[String(chainId)];
    if (!entry) return undefined;
    return { address: entry.address as `0x${string}`, chainId: entry.chainId as number };
  }, [chainId]);

  const isDeployed = !!info?.address && info.address !== ethers.ZeroAddress;

  const contractRO = useMemo(() => {
    if (!readonlyProvider || !info?.address) return undefined;
    return new ethers.Contract(info.address, ImageProofABI.abi, readonlyProvider);
  }, [readonlyProvider, info?.address]);

  const contractRW = useMemo(() => {
    if (!signer || !info?.address) return undefined;
    return new ethers.Contract(info.address, ImageProofABI.abi, signer);
  }, [signer, info?.address]);

  const refreshLockRef = useRef(false);
  const refreshTimerRef = useRef<number | null>(null);

  const refreshHandle = useCallback(async () => {
    if (!contractRO) return;
    if (refreshLockRef.current) return;
    refreshLockRef.current = true;
    try {
      const h = await contractRO.getCount();
      setHandle(h);
    } catch (e) {
      setMessage("getCount 调用失败");
    } finally {
      window.clearTimeout(refreshTimerRef.current as any);
      refreshTimerRef.current = window.setTimeout(() => {
        refreshLockRef.current = false;
      }, 200) as any;
    }
  }, [contractRO]);

  // 取消挂载时自动刷新，避免在开发模式下产生过多 RPC
  // useEffect(() => { refreshHandle(); }, [refreshHandle]);

  const canDecrypt = useMemo(() => {
    return !!(instance && signer && isDeployed && handle && handle !== ethers.ZeroHash && !isDecrypting);
  }, [instance, signer, isDeployed, handle, isDecrypting]);

  const decryptCount = useCallback(async () => {
    if (!info?.address || !instance || !signer || !handle) return;
    try {
      setIsDecrypting(true);
      setMessage("开始解密");
      const storage = new LocalStorageStringStorage();
      const sig = await FhevmDecryptionSignature.loadOrSign(
        instance,
        [info.address],
        signer,
        storage
      );
      if (!sig) { setMessage("无法生成解密签名"); setIsDecrypting(false); return; }
      const res = await instance.userDecrypt(
        [{ handle, contractAddress: info.address }],
        sig.privateKey,
        sig.publicKey,
        sig.signature,
        sig.contractAddresses,
        sig.userAddress,
        sig.startTimestamp,
        sig.durationDays
      );
      const plain = res[handle];
      setClear(plain);
      setMessage("解密完成");
    } catch (e) {
      setMessage("解密失败");
    } finally {
      setIsDecrypting(false);
    }
  }, [info?.address, instance, signer, handle]);

  const canInc = useMemo(() => !!(isDeployed && instance && signer), [isDeployed, instance, signer]);

  const addEnc = useCallback(async (value: number) => {
    if (!info?.address || !instance || !signer || !contractRW) return;
    try {
      const input = instance.createEncryptedInput(info.address, await signer.getAddress());
      input.add32(value);
      const enc = await input.encrypt();
      const tx = await contractRW.addEncryptedToCount(enc.handles[0], enc.inputProof);
      await tx.wait();
      setMessage("加密+1完成");
      await refreshHandle();
    } catch (e) {
      setMessage("加密+1失败");
    }
  }, [info?.address, instance, signer, contractRW, refreshHandle]);

  const store = useCallback(async (hashHex: `0x${string}`, memo: string) => {
    if (!contractRW) return;
    try {
      const tx = await contractRW.storeImageHash(hashHex, memo);
      await tx.wait();
      setMessage("存证完成");
    } catch (e) {
      setMessage("存证失败");
    }
  }, [contractRW]);

  const getProof = useCallback(async (hashHex: `0x${string}`): Promise<{ user: string; imageHash: string; timestamp: bigint; memo: string } | null> => {
    if (!contractRO) return null;
    try {
      const p = await contractRO.getProof(hashHex);
      return p as any;
    } catch {
      return null;
    }
  }, [contractRO]);

  const findTxByHash = useCallback(async (hashHex: `0x${string}`): Promise<{ txHash: string; blockNumber?: number } | null> => {
    if (!contractRO) return null;
    try {
      const filter = (contractRO as any).filters.ImageStored(null, hashHex);
      const logs = await (contractRO as any).queryFilter(filter, 0n, "latest");
      if (!logs || logs.length === 0) return null;
      const log = logs[logs.length - 1];
      return { txHash: log.transactionHash, blockNumber: (log as any).blockNumber };
    } catch {
      return null;
    }
  }, [contractRO]);

  return { isDeployed, message, handle, clear, canDecrypt, decryptCount, canInc, addEnc, store, getProof, findTxByHash, refreshHandle } as const;
}


