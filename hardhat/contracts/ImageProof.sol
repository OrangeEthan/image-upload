// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";
import {FHE, euint32, externalEuint32} from "@fhevm/solidity/lib/FHE.sol";

/**
 * @title ImageProof
 * @notice 简单的图片哈希上链存证合约，演示与 Zama FHEVM 的一致用法：
 *         - 只把图片哈希等明文信息上链
 *         - 演示一个 FHE 字段（如累计计数）读写流程，便于前端集成 Relayer SDK
 */
contract ImageProof is Ownable {
    struct Proof {
        address user;
        bytes32 imageHash; // SHA-256 等
        uint256 timestamp;
        string memo;
    }

    // imageHash => Proof
    mapping(bytes32 => Proof) private proofs;

    // 演示用的 FHE 计数器：累计成功上链的次数（密文存储）
    // 注意：这里仅作为与前端 FHE 流程的对接示例
    euint32 private encryptedCount;

    event ImageStored(address indexed user, bytes32 indexed imageHash, uint256 timestamp, string memo);

    constructor() Ownable(_msgSender()) {
        // 本地链编译/部署：不在构造中调用 FHE 预编译，避免本地链部署失败
        // 在支持 FHEVM 的链（如 Sepolia + Zama）上，可改回：encryptedCount = FHE.asEuint32(0);
    }

    /**
     * @notice 上链存证，存储图片哈希、时间戳、用户地址、备注
     *         若该哈希已存在则直接返回，不重复写入
     */
    function storeImageHash(bytes32 imageHash, string calldata memo) external {
        require(imageHash != bytes32(0), "invalid hash");
        if (proofs[imageHash].user == address(0)) {
            proofs[imageHash] = Proof({
                user: _msgSender(),
                imageHash: imageHash,
                timestamp: block.timestamp,
                memo: memo
            });
            // 本地链：跳过 FHE 计数器逻辑（避免预编译不可用导致的回滚）
            emit ImageStored(_msgSender(), imageHash, block.timestamp, memo);
        }
    }

    function getProof(bytes32 imageHash) external view returns (Proof memory) {
        return proofs[imageHash];
    }

    // 返回 FHE 计数器（ACL/allow 路线，前端通过 Relayer reencrypt 解密）
    function getCount() external view returns (euint32) {
        // 本地链：直接返回存储变量（未启用 FHE 逻辑时其为默认值）
        return encryptedCount;
    }

    // 接收前端的加密输入（externalEuint32 + inputProof）
    function addEncryptedToCount(externalEuint32 /*inputEuint32*/, bytes calldata /*inputProof*/) external {
        // 本地链：无操作，避免 FHE 相关预编译调用
    }
}


