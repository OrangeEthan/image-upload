"use client";

import { useEffect, useState } from "react";
import { ethers } from "ethers";
import { useFhevm } from "@/fhevm/useFhevm";
import { useMetaMask } from "@/hooks/useMetaMask";
import { useImageProof } from "@/hooks/useImageProof";

export default function Page() {
  const { provider, chainId, accounts, connect, signer, readonlyProvider } = useMetaMask();

  const { instance } = useFhevm({ provider, chainId, enabled: true });

  const imageProof = useImageProof({ instance, provider, chainId, signer, readonlyProvider });

  const [file, setFile] = useState<File | null>(null);
  const [fileUrl, setFileUrl] = useState<string>("");
  const [hashHex, setHashHex] = useState<string>("");
  const [memo, setMemo] = useState<string>("");
  const [verifyResult, setVerifyResult] = useState<string>("");
  const [searchHash, setSearchHash] = useState<string>("");
  const [txInfo, setTxInfo] = useState<{ txHash: string; blockNumber?: number } | null>(null);

  useEffect(() => {
    setVerifyResult("");
  }, [hashHex]);

  const onPick = async (f: File | null) => {
    setFile(f);
    setVerifyResult("");
    setFileUrl("");
    if (!f) return;
    const buf = new Uint8Array(await f.arrayBuffer());
    const digest = await crypto.subtle.digest("SHA-256", buf);
    const hex = Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, "0")).join("");
    setHashHex("0x" + hex);
    const url = URL.createObjectURL(f);
    setFileUrl(url);
  };

  const onStore = async () => {
    if (!hashHex) return;
    await imageProof.store(hashHex as `0x${string}`, memo);
    // 存证完成后立即查询一次，便于用户看到结果
    await onVerify();
  };

  const onVerify = async () => {
    if (!hashHex) return;
    const p = await imageProof.getProof(hashHex as `0x${string}`);
    if (p && p.user !== ethers.ZeroAddress) {
      setVerifyResult(`已存证：用户=${p.user} 时间=${new Date(Number(p.timestamp) * 1000).toLocaleString()} 备注=${p.memo}`);
    } else {
      setVerifyResult("未查询到存证");
    }
  };

  

  const copyHash = async () => {
    if (!hashHex) return;
    try { await navigator.clipboard.writeText(hashHex); } catch {}
  };

  const onSearchByHash = async () => {
    const h = (searchHash || "").trim();
    if (!h || !h.startsWith("0x") || h.length !== 66) { setTxInfo(null); setVerifyResult("请输入 0x 开头的 32 字节哈希"); return; }
    const p = await imageProof.getProof(h as `0x${string}`);
    if (!p || p.user === ethers.ZeroAddress) { setTxInfo(null); setVerifyResult("未查询到存证"); return; }
    const tx = await imageProof.findTxByHash(h as `0x${string}`);
    setVerifyResult(`已存证：用户=${p.user} 时间=${new Date(Number(p.timestamp) * 1000).toLocaleString()} 备注=${p.memo}`);
    setTxInfo(tx);
  };

  return (
    <main className="container">
      <div className="card">
        <div className="header">
          <div className="row" style={{ gap: 8 }}>
            <span className="title">图片上链存证</span>
          </div>
          <div className="toolbar">
            <button className="btn" onClick={connect}>连接 MetaMask</button>
            <span className="badge">账户：{accounts?.[0] ? `${accounts[0].slice(0,6)}...${accounts[0].slice(-4)}` : "未连接"}</span>
            <span className="badge">链：{chainId ?? "-"}</span>
          </div>
        </div>

        <div className="panel grid grid-2">
          <div className="col">
            <div className="row">
              <input className="input" type="file" accept="image/*" onChange={(e) => onPick(e.target.files?.[0] ?? null)} />
            </div>
            {fileUrl ? (
              <img src={fileUrl} alt="预览" className="preview" />
            ) : (
              <div className="preview" style={{ display: 'grid', placeItems: 'center', color: 'var(--muted)' }}>选择图片后显示预览</div>
            )}
          </div>

          <div className="col" style={{ gap: 14 }}>
            <div>
              <div className="hint">图片哈希（SHA-256）</div>
              <div className="row">
                <input readOnly className="input mono" value={hashHex} placeholder="选择图片后自动计算" />
                <button className="btn btn-ghost" onClick={copyHash} disabled={!hashHex}>复制</button>
              </div>
            </div>

            <div>
              <div className="hint">备注</div>
              <input className="input" value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="可选：为该存证添加备注" />
            </div>

            <div className="row">
              <button className="btn" onClick={onStore} disabled={!hashHex || !imageProof.isDeployed}>上链存证</button>
              <button className="btn btn-ghost" onClick={onVerify} disabled={!hashHex}>存证查询</button>
            </div>

            <div className="message">{imageProof.message}</div>
            <div className="message">{verifyResult}</div>

            <div className="section" style={{ marginTop: 10, paddingTop: 10 }}>
              <div className="hint">按哈希搜索（0x + 64 位十六进制）</div>
              <div className="row">
                <input className="input mono" placeholder="输入要查询的图片哈希" value={searchHash} onChange={(e) => setSearchHash(e.target.value)} />
                <button className="btn" onClick={onSearchByHash} disabled={!imageProof.isDeployed}>搜索</button>
              </div>
              {txInfo?.txHash ? (
                <div className="row" style={{ marginTop: 8, flexWrap: 'wrap' }}>
                  <span className="badge">交易哈希：<a className="mono" href={`https://etherscan.io/tx/${txInfo.txHash}`} target="_blank" rel="noreferrer">{`${txInfo.txHash.slice(0,10)}...${txInfo.txHash.slice(-8)}`}</a></span>
                  {typeof txInfo.blockNumber !== 'undefined' ? (
                    <span className="badge">区块：<span className="mono">{txInfo.blockNumber}</span></span>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        </div>

        

        <div className="footer">
          <span className="message">仅上链图片哈希，保护隐私</span>
        </div>
      </div>
    </main>
  );
}


