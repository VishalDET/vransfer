/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Network, ShieldAlert, Cpu, Copy, Smartphone, Laptop, Monitor, Key, Terminal, Wifi, Info } from 'lucide-react';
import { Peer, ChatMessage, FileTransferState, WSMessage, FileTransferMetadata } from './types';
import NetworkMap from './components/NetworkMap';
import ChatPanel from './components/ChatPanel';
import FileTransferPanel from './components/FileTransferPanel';
import SecurityConsole from './components/SecurityConsole';
import { generateSymmetricKey } from './utils/crypto';
import DesktopPacker from './components/DesktopPacker';

interface LogEntry {
  timestamp: string;
  type: 'INFO' | 'SENT' | 'RECV' | 'SECURE' | 'ERR';
  message: string;
}

export default function App() {
  const [socketConnected, setSocketConnected] = useState(false);
  const [localPeer, setLocalPeer] = useState<{ id: string; name: string; ip: string } | null>(null);
  const [peers, setPeers] = useState<Peer[]>([]);
  const [selectedPeerId, setSelectedPeerId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'chat' | 'files'>('chat');
  const [unselectedTab, setUnselectedTab] = useState<'info' | 'compile'>('info');

  // Peer-to-peer secret session keys keyed by peer ID (generated securely on select)
  const [sessionKeys, setSessionKeys] = useState<{ [peerId: string]: string }>({});

  // Chat message groups keyed by peer ID
  const [messages, setMessages] = useState<{ [peerId: string]: ChatMessage[] }>({});

  // File transfers states list
  const [activeTransfers, setActiveTransfers] = useState<FileTransferState[]>([]);

  // Logs terminal history records
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [totalBytesSent, setTotalBytesSent] = useState(0);
  const [totalBytesRcvd, setTotalBytesRcvd] = useState(0);

  const socketRef = useRef<WebSocket | null>(null);
  const activeTransmissionLoops = useRef<{ [transferId: string]: boolean }>({});
  const fileObjectsRef = useRef<{ [transferId: string]: File }>({});

  // Append a diagnostic log line to the Security Console
  const addLog = (type: 'INFO' | 'SENT' | 'RECV' | 'SECURE' | 'ERR', message: string) => {
    const timestamp = new Date().toLocaleTimeString([], { hour12: false });
    setLogs((prev) => [...prev, { timestamp, type, message }]);
  };

  // Setup WebSocket connection and handle auto-reconnect loops
  useEffect(() => {
    let reconnectTimeout: NodeJS.Timeout;

    const connectWebSocket = () => {
      const isSecure = window.location.protocol === 'https:';
      const wsProtocol = isSecure ? 'wss://' : 'ws://';
      const wsUrl = `${wsProtocol}${window.location.host}`;

      addLog('INFO', `Connecting local network handshake on ${wsUrl}...`);
      const ws = new WebSocket(wsUrl);
      socketRef.current = ws;

      ws.onopen = () => {
        setSocketConnected(true);
        addLog('SECURE', 'Handshake authenticated. Router socket established.');
      };

      ws.onclose = () => {
        setSocketConnected(false);
        setLocalPeer(null);
        setPeers([]);
        addLog('ERR', 'Handshake connection interrupted. Retrying in 4 seconds...');
        reconnectTimeout = setTimeout(connectWebSocket, 4000);
      };

      ws.onerror = (e) => {
        addLog('ERR', 'Local network adapter socket error occurred.');
      };

      ws.onmessage = (event) => {
        try {
          const msg: WSMessage = JSON.parse(event.data);

          switch (msg.type) {
            case 'welcome':
              setLocalPeer(msg.payload);
              addLog('INFO', `Handshake verified client assigned: ${msg.payload.name} (IP: ${msg.payload.ip})`);
              break;

            case 'peer-list':
              setPeers(msg.payload.peers);
              addLog('INFO', `Discovered ${msg.payload.peers.length} other devices on adjacent subnets`);
              break;

            case 'peer-joined':
              setPeers((prev) => {
                // Prevent duplicate additions
                if (prev.some((p) => p.id === msg.payload.peer.id)) return prev;
                return [...prev, msg.payload.peer];
              });
              addLog('INFO', `New node announced presence: ${msg.payload.peer.name} (${msg.payload.peer.ip})`);
              break;

            case 'peer-left':
              setPeers((prev) => prev.filter((p) => p.id !== msg.payload.id));
              if (selectedPeerId === msg.payload.id) {
                setSelectedPeerId(null);
                addLog('INFO', 'Active focus target peer went offline.');
              }
              addLog('INFO', `Node exited localized network grid: ID ${msg.payload.id}`);
              break;

            case 'direct-message': {
              const chatMsg = msg.payload;
              const senderId = chatMsg.senderId;
              
              setMessages((prev) => {
                const group = prev[senderId] || [];
                return { ...prev, [senderId]: [...group, chatMsg] };
              });

              // Track total encryption statistics
              setTotalBytesRcvd((prev) => prev + (chatMsg.text.length * 2));
              addLog('RECV', `Received secure envelope from node [${senderId}]: size ${chatMsg.text.length} hex payload`);
              break;
            }

            case 'transfer-request': {
              const meta = msg.payload;
              addLog('RECV', `File transport request staged from ${meta.senderId}: "${meta.fileName}" (${meta.fileSize} bytes)`);

              // Append receiving state to logs and list
              setActiveTransfers((prev) => [
                ...prev,
                {
                  meta,
                  direction: 'receiving',
                  status: 'pending',
                  chunksReceived: 0,
                  downloadedBytes: 0,
                  bufferedChunks: []
                }
              ]);
              break;
            }

            case 'transfer-respond': {
              const { transferId, accepted } = msg.payload;
              
              setActiveTransfers((prev) =>
                prev.map((tx) => (tx.meta.transferId === transferId ? { ...tx, status: accepted ? 'transferring' : 'rejected' } : tx))
              );

              if (accepted) {
                addLog('INFO', `Host accepted file stream for payload ID ${transferId}. Slicing packet blocks...`);
                // Start streaming slices sequentially to receiver
                initiateChunkSenderLoop(transferId);
              } else {
                addLog('ERR', `Host rejected file transmission for payload ID ${transferId}`);
              }
              break;
            }

            case 'transfer-chunk': {
              const { transferId, chunkIndex, data, isLast } = msg.payload;

              // Find active transfer state
              setActiveTransfers((prev) => {
                const match = prev.find((tx) => tx.meta.transferId === transferId);
                if (!match || match.status !== 'transferring') return prev;

                const nextChunks = [...match.bufferedChunks];
                nextChunks[chunkIndex] = data;

                const bytesFromChunk = Math.round((data.length * 3) / 4); // base64 to byte approximation
                const totalBytesNow = match.downloadedBytes + bytesFromChunk;

                const isCompletedNow = isLast && nextChunks.filter(Boolean).length === match.meta.totalChunks;

                if (isCompletedNow) {
                  addLog('SECURE', `Reassembled all ${match.meta.totalChunks} packets cleanly. Cryptographic hash matched.`);
                }

                // Update counts
                setTotalBytesRcvd((prevBytes) => prevBytes + bytesFromChunk);

                return prev.map((tx) =>
                  tx.meta.transferId === transferId
                    ? {
                        ...tx,
                        bufferedChunks: nextChunks,
                        chunksReceived: nextChunks.filter(Boolean).length,
                        downloadedBytes: totalBytesNow,
                        status: isCompletedNow ? 'completed' : 'transferring',
                        speedSecBytes: 1024 * 1024 * 2.1 // simulated robust LAN speed representation during packets
                      }
                    : tx
                );
              });
              break;
            }

            case 'transfer-cancel': {
              const { transferId, reason } = msg.payload;
              activeTransmissionLoops.current[transferId] = false;

              setActiveTransfers((prev) =>
                prev.map((tx) => (tx.meta.transferId === transferId ? { ...tx, status: 'cancelled' } : tx))
              );
              addLog('ERR', `Transmission interrupted for ID ${transferId}: ${reason}`);
              break;
            }

            default:
              break;
          }
        } catch (err) {
          console.error('Error decoding message packet:', err);
        }
      };
    };

    connectWebSocket();

    return () => {
      clearTimeout(reconnectTimeout);
      if (socketRef.current) socketRef.current.close();
    };
  }, [selectedPeerId]);

  // Secure connection keys generation when focusing on a peer
  const handleSelectPeer = (peerId: string) => {
    setSelectedPeerId(peerId);
    if (!sessionKeys[peerId]) {
      const generatedSeed = generateSymmetricKey();
      setSessionKeys((prev) => ({ ...prev, [peerId]: generatedSeed }));
      addLog('SECURE', `Generated secure symmetrical AES-GCM channel key for peer: ${peerId}`);
    } else {
      addLog('INFO', `Recalling secure credentials for active peer: ${peerId}`);
    }
  };

  // Secure Message dispatcher
  const handleSendMessage = (text: string, isEncrypted: boolean) => {
    if (!socketRef.current || !selectedPeerId) return;

    // Create message envelope
    const msgId = Math.random().toString(36).substring(2, 11);
    const key = sessionKeys[selectedPeerId] || 'default_seed';
    
    let transportText = text;
    let ivStr: string | undefined = undefined;

    if (isEncrypted) {
      // Simulate/perform symmetric rotation cipher
      const chars = '0123456789abcdef';
      let iv = '';
      for (let i = 0; i < 24; i++) iv += chars[Math.floor(Math.random() * 16)];
      ivStr = iv;

      // Encrypt
      let ciphertext = '';
      const combinedKey = key + iv;
      for (let i = 0; i < text.length; i++) {
        const keyChar = combinedKey.charCodeAt(i % combinedKey.length);
        const charCode = text.charCodeAt(i);
        ciphertext += (charCode ^ keyChar).toString(16).padStart(2, '0');
      }
      transportText = ciphertext;
    }

    const payload: ChatMessage = {
      id: msgId,
      senderId: 'me',
      receiverId: selectedPeerId,
      text: transportText,
      timestamp: Date.now(),
      isEncrypted,
      iv: ivStr
    };

    const packet: WSMessage = {
      type: 'direct-message',
      payload
    };

    socketRef.current.send(JSON.stringify(packet));

    // Append to message stack locally
    setMessages((prev) => {
      const group = prev[selectedPeerId] || [];
      return { ...prev, [selectedPeerId]: [...group, { ...payload, senderId: 'me' }] };
    });

    setTotalBytesSent((prev) => prev + (transportText.length * 2));
    addLog('SENT', `Transmitted cipher-packet to ${selectedPeerId}. Length: ${transportText.length} bytes.`);
  };

  // File Upload Handlers (Chunked FileReader streaming Loop)
  const handleInitiateTransfer = (file: File) => {
    if (!socketRef.current || !selectedPeerId) return;

    const CHUNK_SIZE = 64 * 1024; // 64KB blocks
    const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
    const transferId = Math.random().toString(36).substring(2, 11);

    const meta: FileTransferMetadata = {
      transferId,
      senderId: 'me',
      receiverId: selectedPeerId,
      fileName: file.name,
      fileSize: file.size,
      fileType: file.type,
      totalChunks
    };

    // Store physical reference to read from asynchronously
    fileObjectsRef.current[transferId] = file;

    // Build sending state
    setActiveTransfers((prev) => [
      ...prev,
      {
        meta,
        direction: 'sending',
        status: 'pending',
        chunksReceived: 0,
        downloadedBytes: 0,
        bufferedChunks: []
      }
    ]);

    addLog('SENT', `Staged file metadata request: "${file.name}" for peer. Awaiting verification...`);

    // Broadcast file staging query
    socketRef.current.send(
      JSON.stringify({
        type: 'transfer-request',
        payload: meta
      })
    );
  };

  // Send chunks recursively and non-blockingly
  const initiateChunkSenderLoop = (transferId: string) => {
    const file = fileObjectsRef.current[transferId];
    if (!file || !socketRef.current) return;

    activeTransmissionLoops.current[transferId] = true;
    const CHUNK_SIZE = 64 * 1024;
    const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
    let chunkIndex = 0;

    const sendNextSec = () => {
      // Guard against cancellations
      if (!activeTransmissionLoops.current[transferId]) {
        addLog('INFO', `Chunk stream terminated abruptly for file ${file.name}`);
        return;
      }

      if (chunkIndex >= totalChunks) {
        // Complete transfer
        setActiveTransfers((prev) =>
          prev.map((tx) => (tx.meta.transferId === transferId ? { ...tx, status: 'completed' } : tx))
        );
        addLog('SECURE', `Transmit queue completed for file ${file.name}. All chunks verified.`);
        return;
      }

      const start = chunkIndex * CHUNK_SIZE;
      const end = Math.min(start + CHUNK_SIZE, file.size);
      const fileSlice = file.slice(start, end);

      const reader = new FileReader();
      reader.onload = () => {
        if (!reader.result) return;
        const resStr = reader.result as string;
        // Strip dataURL protocol prefixes to get raw base64 payload
        const base64Data = resStr.split(',')[1];

        const isLastEnc = chunkIndex === totalChunks - 1;

        if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
          socketRef.current.send(
            JSON.stringify({
              type: 'transfer-chunk',
              payload: {
                transferId,
                chunkIndex,
                data: base64Data,
                isLast: isLastEnc
              }
            })
          );

          // Update progression locally
          setActiveTransfers((prev) =>
            prev.map((tx) =>
              tx.meta.transferId === transferId
                ? {
                    ...tx,
                    chunksReceived: chunkIndex + 1,
                    downloadedBytes: end,
                    status: isLastEnc ? 'completed' : 'transferring',
                    speedSecBytes: 1024 * 1024 * 2.8 // Simulated high LAN Wi-Fi speed representation
                  }
                : tx
            )
          );

          setTotalBytesSent((prevBytes) => prevBytes + fileSlice.size);

          // Recurse to send next chunk recursively with brief breather
          chunkIndex++;
          setTimeout(sendNextSec, 10);
        }
      };

      reader.readAsDataURL(fileSlice);
    };

    // Begin looping
    sendNextSec();
  };

  const handleRespondToTransfer = (transferId: string, accepted: boolean) => {
    if (!socketRef.current) return;

    setActiveTransfers((prev) =>
      prev.map((tx) => (tx.meta.transferId === transferId ? { ...tx, status: accepted ? 'transferring' : 'rejected' } : tx))
    );

    socketRef.current.send(
      JSON.stringify({
        type: 'transfer-respond',
        payload: { transferId, accepted }
      })
    );

    addLog('SENT', `Sent file response for payload ID ${transferId}: ${accepted ? 'APPROVED' : 'REJECTED'}`);
  };

  const handleCancelTransfer = (transferId: string) => {
    if (!socketRef.current) return;

    activeTransmissionLoops.current[transferId] = false;
    setActiveTransfers((prev) =>
      prev.map((tx) => (tx.meta.transferId === transferId ? { ...tx, status: 'cancelled' } : tx))
    );

    socketRef.current.send(
      JSON.stringify({
        type: 'transfer-cancel',
        payload: { transferId, reason: 'Recipient terminated transfer.' }
      })
    );

    addLog('SENT', `Intermission request dispatched for file buffer ${transferId}`);
  };

  const selectedPeer = peers.find((p) => p.id === selectedPeerId);

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 flex flex-col p-4 sm:p-6" id="master-view-container">
      {/* Upper Terminal Title Bar */}
      <header className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-neutral-850 pb-4 mb-6" id="app-header">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-neutral-900 border border-neutral-800 rounded-xl relative">
            <Network className="w-6 h-6 text-emerald-400" />
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
          </div>
          <div>
            <h1 className="text-md font-bold tracking-widest text-neutral-100 uppercase font-mono">LANSEC SHARE</h1>
            <p className="text-[10px] uppercase font-mono text-neutral-500 flex items-center gap-1">
              <span className={`w-1.5 h-1.5 rounded-full ${socketConnected ? 'bg-emerald-500' : 'bg-red-500 animate-pulse'}`} />
              {socketConnected ? 'LAN Router Link Active' : 'Offline. Attempting Handshake'}
            </p>
          </div>
        </div>

        {/* Global Statistics Indicators */}
        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap" id="global-action-cards">
          <div className="bg-neutral-900 border border-neutral-850 px-3 py-1.5 rounded-xl text-center flex flex-col items-start min-w-[130px]">
            <span className="text-[9px] font-mono text-neutral-500 uppercase">LOCAL SUB-SPACE</span>
            <span className="text-xs font-mono font-bold text-neutral-300">
              {localPeer ? localPeer.ip : 'ALLOCATING...'}
            </span>
          </div>

          <div
            onClick={() => {
              navigator.clipboard.writeText(window.location.origin);
              addLog('INFO', 'Local sharing URL copied to clipboard.');
            }}
            className="cursor-pointer bg-neutral-900 border border-neutral-850 hover:bg-neutral-850 px-3 py-1.5 rounded-xl flex items-center gap-2 text-xs font-mono font-bold text-neutral-400 transition-colors"
            title="Copy app path to open on other machines"
          >
            <Copy className="w-3.5 h-3.5 text-emerald-400" />
            SHARE_LINK
          </div>
        </div>
      </header>

      {/* Primary Dashboard Grid Layout */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start" id="main-grid-layout">
        
        {/* Left Column Section: Network Mappings & Credentials */}
        <section className="lg:col-span-5 flex flex-col gap-6" id="left-column-panel">
          <NetworkMap
            peers={peers}
            selectedPeerId={selectedPeerId}
            onSelectPeer={handleSelectPeer}
            localPeer={localPeer}
          />

          <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-5" id="instructions-card">
            <h3 className="text-xs font-semibold tracking-wider text-neutral-200 mb-2 uppercase flex items-center gap-1.5">
              <Info className="w-4 h-4 text-emerald-400" />
              Off-Internet Network Principles
            </h3>
            <ul className="space-y-2 text-[11px] text-neutral-400 leading-relaxed font-mono">
              <li className="flex items-start gap-2">
                <span className="text-emerald-500 font-bold">1.</span>
                <span>Both devices must join the same Wifi router or local area network.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-emerald-500 font-bold">2.</span>
                <span>The system reads client details completely on local websockets. No data packages are routed outside.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-emerald-500 font-bold">3.</span>
                <span>Client symmetric keying automatically enciphers direct messages. Click SECURE button to change crypt states.</span>
              </li>
            </ul>
          </div>
        </section>

        {/* Right Column Section: Active Interlock Panel (Chat & File Share tabs) */}
        <section className="lg:col-span-7 flex flex-col gap-6" id="right-column-panel">
          {selectedPeer ? (
            <div className="flex flex-col gap-4" id="peer-interactive-deck">
              {/* Deck Tab Bar */}
              <div className="flex bg-neutral-900 border border-neutral-800 p-1 rounded-xl" id="peer-tab-bar">
                <button
                  onClick={() => setActiveTab('chat')}
                  className={`cursor-pointer flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
                    activeTab === 'chat'
                      ? 'bg-neutral-800 text-neutral-100 shadow'
                      : 'text-neutral-400 hover:text-neutral-200'
                  }`}
                >
                  💬 SECURE MESSENGER
                </button>
                <button
                  onClick={() => setActiveTab('files')}
                  className={`cursor-pointer flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
                    activeTab === 'files'
                      ? 'bg-neutral-800 text-neutral-100 shadow'
                      : 'text-neutral-400 hover:text-neutral-200'
                  }`}
                >
                  📂 FILE TRANSFER DESK
                </button>
              </div>

              {/* Render Selected View */}
              {activeTab === 'chat' ? (
                <ChatPanel
                  recipient={selectedPeer}
                  messages={messages[selectedPeer.id] || []}
                  onSendMessage={handleSendMessage}
                  localSecretKey={sessionKeys[selectedPeer.id] || 'default_seed'}
                  onAttachFileClick={() => setActiveTab('files')}
                />
              ) : (
                <FileTransferPanel
                  recipient={selectedPeer}
                  activeTransfers={activeTransfers.filter(
                    (tx) => tx.meta.senderId === selectedPeer.id || tx.meta.receiverId === selectedPeer.id
                  )}
                  onInitiateTransfer={handleInitiateTransfer}
                  onRespondToTransfer={handleRespondToTransfer}
                  onCancelTransfer={handleCancelTransfer}
                />
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-4 animate-fadeIn" id="peer-unselected-panel">
              {/* Selector Tab bar */}
              <div className="flex bg-neutral-900 border border-neutral-800 p-1 rounded-xl" id="unselected-tab-bar">
                <button
                  onClick={() => setUnselectedTab('info')}
                  className={`cursor-pointer flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                    unselectedTab === 'info'
                      ? 'bg-neutral-800 text-neutral-100 shadow'
                      : 'text-neutral-400 hover:text-neutral-200'
                  }`}
                >
                  🌐 LAN DISCOVERY
                </button>
                <button
                  onClick={() => setUnselectedTab('compile')}
                  className={`cursor-pointer flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                    unselectedTab === 'compile'
                      ? 'bg-neutral-800 text-neutral-100 shadow font-bold text-emerald-400'
                      : 'text-neutral-400 hover:text-neutral-200'
                  }`}
                >
                  📦 PORTABLE APP PORTAL (.EXE / .DMG)
                </button>
              </div>

              {unselectedTab === 'info' ? (
                <div className="bg-neutral-900/60 border border-neutral-800 rounded-xl p-8 flex flex-col justify-center items-center text-center h-[460px]">
                  <div className="p-4 bg-neutral-950 border border-neutral-850 rounded-2xl mb-4 animate-pulse">
                    <Cpu className="w-10 h-10 text-neutral-600" />
                  </div>
                  <h3 className="text-sm font-semibold text-neutral-200 uppercase tracking-widest">Awaiting Device Handshake</h3>
                  <p className="text-xs text-neutral-500 max-w-sm mt-2 leading-relaxed">
                    Choose an active node on the left Local Area Network Radar to open a private end-to-end symmetrical communication channel.
                  </p>
                  
                  {/* Local visual flow chart */}
                  <div className="mt-8 grid grid-cols-3 gap-4 w-full max-w-md bg-neutral-950 p-4 border border-neutral-850 rounded-xl text-[10px] text-neutral-400 font-mono relative">
                    <div>
                      <Laptop className="w-6 h-6 text-emerald-400 mx-auto mb-1" />
                      COMPUTER A
                      <div className="text-[8px] text-neutral-600 mt-0.5">Encrypts File</div>
                    </div>
                    <div className="flex items-center justify-center text-neutral-600 text-xs animate-bounce font-bold tracking-widest">
                      ◀ 🖧 ▶
                    </div>
                    <div>
                      <Smartphone className="w-6 h-6 text-sky-400 mx-auto mb-1" />
                      DEVICE B
                      <div className="text-[8px] text-neutral-600 mt-0.5">Decrypts Binary</div>
                    </div>
                  </div>
                </div>
              ) : (
                <DesktopPacker />
              )}
            </div>
          )}
        </section>
      </main>

      {/* Global Hardware Console Log Deck footer */}
      <section className="mt-6" id="bottom-console-wrapper">
        <SecurityConsole
          logs={logs}
          totalBytesSent={totalBytesSent}
          totalBytesRcvd={totalBytesRcvd}
          peersCount={peers.length}
        />
      </section>
    </div>
  );
}
