import { openDB, IDBPDatabase, DBSchema } from "idb";

type StoredKey = { publicKeyId: string; publicKey: Uint8Array };
type StoredParams = { publicParamsId: string; publicParams: Uint8Array };

interface DB extends DBSchema {
  pk: { key: string; value: { acl: `0x${string}`; value: StoredKey } };
  pp: { key: string; value: { acl: `0x${string}`; value: StoredParams } };
}

let _db: Promise<IDBPDatabase<DB>> | undefined;

async function getDB() {
  if (_db) return _db;
  if (typeof window === "undefined") return undefined;
  _db = openDB<DB>("fhevm", 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains("pk")) db.createObjectStore("pk", { keyPath: "acl" });
      if (!db.objectStoreNames.contains("pp")) db.createObjectStore("pp", { keyPath: "acl" });
    }
  });
  return _db;
}

export async function publicKeyStorageGet(acl: `0x${string}`): Promise<{ publicKey?: { id: string | null; data: Uint8Array | null }; publicParams: { "2048": StoredParams } | null }> {
  const db = await getDB();
  if (!db) return { publicParams: null };
  let k: StoredKey | null = null;
  let p: StoredParams | null = null;
  try { k = (await db.get("pk", acl))?.value ?? null; } catch {}
  try { p = (await db.get("pp", acl))?.value ?? null; } catch {}
  const publicKey = k ? { id: k.publicKeyId, data: k.publicKey } : undefined;
  const publicParams = p ? { "2048": p } : null;
  return { ...(publicKey ? { publicKey } : {}), publicParams };
}

export async function publicKeyStorageSet(acl: `0x${string}`, publicKey: StoredKey | null, publicParams: StoredParams | null) {
  const db = await getDB();
  if (!db) return;
  if (publicKey) await db.put("pk", { acl, value: publicKey });
  if (publicParams) await db.put("pp", { acl, value: publicParams });
}


