import * as fs from "fs";
import * as path from "path";

const CONTRACT_NAME = "ImageProof";

const hardhatDir = path.resolve("../hardhat");
const deploymentsDir = path.join(hardhatDir, "deployments");
const outDir = path.resolve("./abi");

if (!fs.existsSync(hardhatDir)) {
  console.error("Hardhat dir not found:", hardhatDir);
  process.exit(0);
}

if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);

function readDeployment(chainName, chainId) {
  const dir = path.join(deploymentsDir, chainName);
  if (!fs.existsSync(dir)) return undefined;
  const p = path.join(dir, `${CONTRACT_NAME}.json`);
  if (!fs.existsSync(p)) return undefined;
  const json = JSON.parse(fs.readFileSync(p, "utf-8"));
  return { abi: json.abi, address: json.address, chainId, chainName };
}

const localhost = readDeployment("localhost", 31337);
const sepolia = readDeployment("sepolia", 11155111) || (localhost ? { abi: localhost.abi, address: "0x0000000000000000000000000000000000000000", chainId: 11155111, chainName: "sepolia" } : undefined);

if (!localhost && !sepolia) {
  console.warn("No deployments found. Run hardhat deploy first.");
  process.exit(0);
}

const abi = JSON.stringify({ abi: (localhost || sepolia).abi }, null, 2);

const zero = "0x0000000000000000000000000000000000000000";
const tsAbi = `export const ${CONTRACT_NAME}ABI = ${abi} as const;\n`;
const tsAddr = `export const ${CONTRACT_NAME}Addresses = {\n  "31337": { address: "${localhost?.address ?? zero}", chainId: 31337, chainName: "hardhat" },\n  "11155111": { address: "${sepolia?.address ?? zero}", chainId: 11155111, chainName: "sepolia" }\n} as const;\n`;

fs.writeFileSync(path.join(outDir, `${CONTRACT_NAME}ABI.ts`), tsAbi, "utf-8");
fs.writeFileSync(path.join(outDir, `${CONTRACT_NAME}Addresses.ts`), tsAddr, "utf-8");
console.log("ABI generated in", outDir);


