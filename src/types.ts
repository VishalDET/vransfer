/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type OSPlatform = 'Windows' | 'macOS' | 'Linux' | 'Android' | 'iOS' | 'Unknown';

export interface Peer {
  id: string;
  name: string;
  os: OSPlatform;
  browser: string;
  ip: string;
  publicKey?: string; // Client's public key for cryptographic key exchange
  joinedAt: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  receiverId: string; // "broadcast" for global network, or specific peer ID
  text: string; // ciphertext (if encrypted) or plain text
  timestamp: number;
  isEncrypted: boolean;
  iv?: string; // Initialization vector for client-side encryption
}

export interface FileTransferMetadata {
  transferId: string;
  senderId: string;
  receiverId: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  totalChunks: number;
  encryptionIv?: string;
  secureHash?: string; // Simulated or real SHA-256 signature
}

export interface FileTransferState {
  meta: FileTransferMetadata;
  direction: 'sending' | 'receiving';
  status: 'pending' | 'accepted' | 'transferring' | 'completed' | 'rejected' | 'cancelled' | 'failed';
  chunksReceived: number;
  downloadedBytes: number;
  startTime?: number;
  speedSecBytes?: number; // Bytes per second
  bufferedChunks: string[]; // Store incoming base64 chunks
}

export type WSMessage =
  | { type: 'welcome'; payload: { id: string; ip: string; name: string } }
  | { type: 'peer-list'; payload: { peers: Peer[] } }
  | { type: 'peer-joined'; payload: { peer: Peer } }
  | { type: 'peer-left'; payload: { id: string } }
  | { type: 'direct-message'; payload: ChatMessage }
  | { type: 'transfer-request'; payload: FileTransferMetadata }
  | { type: 'transfer-respond'; payload: { transferId: string; accepted: boolean } }
  | { type: 'transfer-chunk'; payload: { transferId: string; chunkIndex: number; data: string; isLast: boolean } }
  | { type: 'transfer-cancel'; payload: { transferId: string; reason: string } }
  | { type: 'ping' }
  | { type: 'pong' };
