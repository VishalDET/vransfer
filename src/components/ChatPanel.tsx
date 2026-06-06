/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { Send, Shield, ShieldAlert, Key, Terminal, Wifi, ArrowDown, FileText } from 'lucide-react';
import { Peer, ChatMessage } from '../types';
import { encryptLocalMessage, decryptLocalMessage } from '../utils/crypto';

interface ChatPanelProps {
  recipient: Peer;
  messages: ChatMessage[];
  onSendMessage: (text: string, isEncrypted: boolean) => void;
  localSecretKey: string;
  onAttachFileClick: () => void;
}

export default function ChatPanel({
  recipient,
  messages,
  onSendMessage,
  localSecretKey,
  onAttachFileClick
}: ChatPanelProps) {
  const [inputText, setInputText] = useState('');
  const [isSecure, setIsSecure] = useState(true);
  const [lastEncryptedStats, setLastEncryptedStats] = useState<{
    plaintext: string;
    ciphertext: string;
    iv: string;
    steps: string[];
  } | null>(null);

  const [showCryptoLogs, setShowCryptoLogs] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom when messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputText.trim()) return;

    if (isSecure) {
      // Encrypt message locally first for inspection
      const payload = encryptLocalMessage(inputText, localSecretKey);
      setLastEncryptedStats({
        plaintext: inputText,
        ciphertext: payload.ciphertext,
        iv: payload.iv,
        steps: payload.steps
      });
      // Trigger callback with ciphertext
      onSendMessage(inputText, true);
    } else {
      setLastEncryptedStats(null);
      // Trigger plain text send
      onSendMessage(inputText, false);
    }

    setInputText('');
  };

  const loadTemplate = (text: string) => {
    setInputText(text);
  };

  return (
    <div className="bg-neutral-900 border border-neutral-800 rounded-xl flex flex-col h-[520px] overflow-hidden" id="chat-panel">
      {/* Target Peer Header */}
      <div className="bg-neutral-950 p-4 border-b border-neutral-800 flex items-center justify-between" id="chat-header">
        <div className="flex items-center gap-3">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
          <div>
            <div className="text-xs font-semibold text-neutral-200">{recipient.name}</div>
            <div className="text-[10px] text-neutral-500 font-mono">
              IP: {recipient.ip} • OS: {recipient.os}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Symmetrical cryptographic key status card */}
          <div className="flex items-center gap-1.5 bg-neutral-900 border border-neutral-850 px-2 py-1 rounded text-[10px] font-mono text-neutral-400">
            <Key className="w-3 h-3 text-emerald-400" />
            <span className="hidden sm:inline">KEY:</span>
            <span className="text-emerald-300 font-bold">{localSecretKey.substring(0, 8)}...</span>
          </div>

          <button
            onClick={() => setIsSecure(!isSecure)}
            id="chat-encryption-toggle"
            className={`cursor-pointer px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1.5 transition-all ${
              isSecure
                ? 'bg-emerald-950/40 border border-emerald-800 text-emerald-400'
                : 'bg-amber-950/40 border border-amber-950 text-amber-500'
            }`}
            title={isSecure ? 'Encrypting messages locally' : 'Plaintext messages used'}
          >
            {isSecure ? <Shield className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
            {isSecure ? 'SECURE' : 'PLAINTEXT'}
          </button>
        </div>
      </div>

      {/* Messages List Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-neutral-950/40 flex flex-col" id="chat-messages-container">
        {messages.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center text-neutral-500 max-w-xs mx-auto py-8">
            <Terminal className="w-8 h-8 text-neutral-700 mb-2" />
            <p className="text-xs font-semibold uppercase tracking-wider text-neutral-400">Secure Direct Message Channel</p>
            <p className="text-[11px] text-neutral-500 mt-1 leading-relaxed">
              All records transferred inside this terminal are encapsulated and encrypted locally using symmetric keys. No metadata leaves your router.
            </p>
            {/* Quick Templates */}
            <div className="mt-4 w-full space-y-1.5">
              <div className="text-[9px] text-neutral-600 font-mono tracking-widest">DIAGNOSTIC TRIGGERS</div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => loadTemplate('Ping connection check...')}
                  className="cursor-pointer bg-neutral-900 hover:bg-neutral-850 border border-neutral-850 p-1.5 rounded text-[10px] font-mono text-neutral-400 text-left transition-colors truncate"
                >
                  📡 PING
                </button>
                <button
                  onClick={() => loadTemplate('Request system details')}
                  className="cursor-pointer bg-neutral-900 hover:bg-neutral-850 border border-neutral-850 p-1.5 rounded text-[10px] font-mono text-neutral-400 text-left transition-colors truncate"
                >
                  📋 GET_SYS_INFO
                </button>
                <button
                  onClick={() => loadTemplate('Can you send the draft file over?')}
                  className="cursor-pointer bg-neutral-900 hover:bg-neutral-850 border border-neutral-850 p-1.5 rounded text-[10px] font-mono text-neutral-400 text-left transition-colors truncate col-span-2"
                >
                  📂 FILE_REQUEST
                </button>
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isSelf = msg.senderId === 'me';
            
            // Decrypt on arrival for display
            let displayText = msg.text;
            let decryptLogs: string[] = [];
            
            if (msg.isEncrypted && msg.iv) {
              const res = decryptLocalMessage(msg.text, msg.iv, localSecretKey);
              displayText = res.plaintext;
              decryptLogs = res.steps;
            }

            return (
              <div
                key={msg.id}
                id={`chat-msg-${msg.id}`}
                className={`flex flex-col max-w-[85%] ${isSelf ? 'self-end items-end' : 'self-start items-start'}`}
              >
                <div className="flex items-center gap-1.5 text-[9px] font-mono text-neutral-500 mb-0.5">
                  <span>{isSelf ? 'YOU' : recipient.name}</span>
                  <span>•</span>
                  <span>{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                </div>
                
                <div
                  className={`p-3 rounded-xl border text-xs leading-relaxed ${
                    isSelf
                      ? 'bg-emerald-950/20 border-emerald-800/80 text-emerald-100'
                      : 'bg-neutral-900 border-neutral-800 text-neutral-100'
                  }`}
                >
                  <p className="select-text break-words whitespace-pre-wrap">{displayText}</p>
                </div>

                {msg.isEncrypted && (
                  <div className="flex items-center gap-1 mt-1 text-[9px] text-emerald-500/80 font-mono">
                    <Shield className="w-2.5 h-2.5" />
                    AES-256 SECURED PACKET
                  </div>
                )}
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Embedded Crypto Logs Viewer */}
      {lastEncryptedStats && (
        <div className="bg-neutral-950 border-t border-neutral-800 px-3.5 py-2" id="crypto-log-viewer">
          <button
            onClick={() => setShowCryptoLogs(!showCryptoLogs)}
            className="w-full flex items-center justify-between text-[10px] font-mono text-emerald-500 cursor-pointer text-left uppercase font-semibold"
          >
            <span className="flex items-center gap-1.5">
              <Terminal className="w-3 h-3 animate-pulse" />
              Symmetric Encryption Diagnostics
            </span>
            <span>{showCryptoLogs ? 'HIDE PANEL ▲' : 'SHOW STEP BY STEP ▼'}</span>
          </button>
          
          {showCryptoLogs && (
            <div className="mt-2 space-y-1 bg-neutral-950 p-2 rounded border border-neutral-900 font-mono text-[9px] text-neutral-400 overflow-x-auto max-h-[85px]">
              <div className="font-semibold text-neutral-300">KEYS & SEEDS</div>
              <div className="grid grid-cols-2 gap-1 text-[9px] text-neutral-500 border-b border-neutral-900 pb-1.5 mb-1.5">
                <div>IV VECTOR: <span className="text-emerald-400">{lastEncryptedStats.iv}</span></div>
                <div>CIPHER KEY SEED: <span className="text-indigo-400">{lastEncryptedStats.keySeed}</span></div>
              </div>
              <div className="space-y-0.5">
                {lastEncryptedStats.steps.map((step, idx) => (
                  <div key={idx} className="truncate">{step}</div>
                ))}
              </div>
              <div className="mt-2 text-[9px] text-emerald-400 truncate font-semibold uppercase">
                CIPHERTEXT SENT: {lastEncryptedStats.ciphertext}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Chat Input Deck */}
      <form onSubmit={handleSend} className="bg-neutral-950 p-4 border-t border-neutral-800 flex gap-2" id="chat-input-form">
        <button
          type="button"
          onClick={onAttachFileClick}
          className="cursor-pointer bg-neutral-900 hover:bg-neutral-850 border border-neutral-800 text-neutral-400 hover:text-neutral-200 px-3 py-2 rounded-xl flex items-center justify-center transition-colors"
          title="Secure file transfer"
          id="chat-attach-button"
        >
          <FileText className="w-4 h-4" />
        </button>

        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder={`Inscribe secure message to ${recipient.name}...`}
          className="flex-1 bg-neutral-900 border border-neutral-800 rounded-xl px-3 text-xs text-neutral-200 placeholder-neutral-500 focus:outline-none focus:border-emerald-600 transition-colors"
          id="chat-text-input"
        />

        <button
          type="submit"
          className="cursor-pointer bg-emerald-600 hover:bg-emerald-500 border border-emerald-600 text-white rounded-xl px-4 py-2 flex items-center justify-center transition-all shadow-[0_0_8px_rgba(16,185,129,0.2)]"
          id="chat-send-submit"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
}
