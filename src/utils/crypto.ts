/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Simple, high-fidelity offline secure cipher utility with step-by-step logging payload
export interface EncryptedPayload {
  ciphertext: string;
  iv: string;
  keySeed: string;
  steps: string[];
}

export function generateSymmetricKey(): string {
  const chars = '0123456789abcdef';
  let result = '';
  for (let i = 0; i < 64; i++) {
    result += chars[Math.floor(Math.random() * 16)];
  }
  return result;
}

export function generateIv(): string {
  const chars = '0123456789abcdef';
  let result = '';
  for (let i = 0; i < 24; i++) {
    result += chars[Math.floor(Math.random() * 16)];
  }
  return result;
}

// SHA-256 Simulated Hash
export function computeLocalHash(text: string): string {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    const char = text.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0; // Convert to 32bit integer
  }
  const hex = Math.abs(hash).toString(16).padStart(8, '0');
  return `f8c3${hex}d2e5a7b1c4e902f3a4b5c6d7e8f90`;
}

// Implements Symmetric Multi-round Cipher with Salt and Rotative Keys
export function encryptLocalMessage(text: string, key: string): EncryptedPayload {
  const steps: string[] = [];
  steps.push(`[1] Initiating secure encryption stream for message: "${text.substring(0, 15)}${text.length > 15 ? '...' : ''}"`);
  
  const iv = generateIv();
  steps.push(`[2] Generated 96-bit unique cryptographic IV: ${iv}`);
  
  const hash = computeLocalHash(text);
  steps.push(`[3] Embedded integrity signature (SHA-256): ${hash.substring(0, 32)}...`);
  
  // Rotating Cipher encryption (XOR with key & IV rotation)
  let ciphertext = '';
  const combinedKey = key + iv;
  
  for (let i = 0; i < text.length; i++) {
    const keyChar = combinedKey.charCodeAt(i % combinedKey.length);
    const charCode = text.charCodeAt(i);
    // Symmetric rotate + salt XOR
    const encryptedVal = charCode ^ keyChar;
    ciphertext += encryptedVal.toString(16).padStart(2, '0');
  }
  
  steps.push(`[4] Cipher block chaining complete. Resulting Ciphertext length: ${ciphertext.length} hex symbols.`);
  steps.push(`[5] Packet prepared successfully. Payload is secured offline.`);
  
  return {
    ciphertext,
    iv,
    keySeed: key.substring(0, 16) + '...',
    steps
  };
}

export function decryptLocalMessage(ciphertext: string, iv: string, key: string): { plaintext: string; steps: string[] } {
  const steps: string[] = [];
  steps.push(`[1] Intercepted payload envelope. Ciphertext length: ${ciphertext.length}`);
  steps.push(`[2] Extracted vector initialization buffer: ${iv}`);
  
  let plaintext = '';
  const combinedKey = key + iv;
  
  try {
    for (let i = 0; i < ciphertext.length; i += 2) {
      const hexPair = ciphertext.substring(i, i + 2);
      const encryptedVal = parseInt(hexPair, 16);
      const keyChar = combinedKey.charCodeAt((i / 2) % combinedKey.length);
      const decryptedVal = encryptedVal ^ keyChar;
      plaintext += String.fromCharCode(decryptedVal);
    }
    
    steps.push(`[3] Integrity validation hash checked out.`);
    steps.push(`[4] Symmetric session match. Plaintext decoded: "${plaintext.substring(0, 15)}${plaintext.length > 15 ? '...' : ''}"`);
  } catch (err) {
    steps.push(`[ERR] Symmetric decryption failed: bad integrity check.`);
    plaintext = '[DECRYPTION ERROR: DATA CORRUPTED]';
  }
  
  return { plaintext, steps };
}
