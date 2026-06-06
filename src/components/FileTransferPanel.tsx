/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import { UploadCloud, File, HelpCircle, HardDriveDownload, Ban, CheckCircle2, ShieldEllipsis, AlertTriangle } from 'lucide-react';
import { Peer, FileTransferState } from '../types';

interface FileTransferPanelProps {
  recipient: Peer;
  activeTransfers: FileTransferState[];
  onInitiateTransfer: (file: File) => void;
  onRespondToTransfer: (transferId: string, accepted: boolean) => void;
  onCancelTransfer: (transferId: string) => void;
}

export default function FileTransferPanel({
  recipient,
  activeTransfers,
  onInitiateTransfer,
  onRespondToTransfer,
  onCancelTransfer
}: FileTransferPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onInitiateTransfer(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onInitiateTransfer(e.target.files[0]);
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const triggerDownload = (transfer: FileTransferState) => {
    try {
      // Reconstitute file from base64 chunks
      const combinedBase64 = transfer.bufferedChunks.join('');
      
      // Determine base64 header
      let dataUrl = combinedBase64;
      if (!dataUrl.startsWith('data:')) {
        dataUrl = `data:${transfer.meta.fileType || 'application/octet-stream'};base64,${combinedBase64}`;
      }

      // Convert data URL to Blob to trigger download cleanly
      fetch(dataUrl)
        .then((res) => res.blob())
        .then((blob) => {
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = transfer.meta.fileName;
          document.body.appendChild(a);
          a.click();
          window.URL.revokeObjectURL(url);
          document.body.removeChild(a);
        });
    } catch (err) {
      console.error('Error during packet reconstitution:', err);
      alert('Failed to reassemble file chunks. Try transferring again.');
    }
  };

  return (
    <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-5" id="file-transfer-panel">
      <div className="flex justify-between items-center mb-4">
        <div>
          <h2 className="text-sm font-semibold tracking-wide text-neutral-200 uppercase">Secure File Transfer Desk</h2>
          <p className="text-[10px] text-neutral-500 font-mono">STAGING FILE TRANSMISSIONS FOR: {recipient.name}</p>
        </div>
      </div>

      {/* Drag & Drop File Vault Vault */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        id="file-dropzone"
        className={`relative min-h-[140px] rounded-xl border-2 border-dashed flex flex-col justify-center items-center text-center p-6 cursor-pointer transition-all duration-200 hover:border-emerald-500 ${
          isDragOver
            ? 'border-emerald-500 bg-emerald-950/20'
            : 'border-neutral-800 bg-neutral-950/40 hover:bg-neutral-950/80'
        }`}
      >
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          className="hidden"
          id="file-hidden-input"
        />

        <UploadCloud className={`w-8 h-8 ${isDragOver ? 'text-emerald-400 animate-bounce' : 'text-neutral-500'} mb-2`} />
        
        <p className="text-xs font-semibold text-neutral-300">
          DROP FILE HERE OR BROWSE LOCAL STORAGE
        </p>
        <p className="text-[10px] text-neutral-500 font-mono mt-1 leading-snug">
          Maximum file size is limited only by system memory.<br />
          Files are sliced into 64KB binary blocks, encrypted, and streamed offline.
        </p>
      </div>

      {/* Active Transfer Ledger list */}
      <div className="mt-6 space-y-3.5" id="active-transfers-ledger">
        <div className="text-[10px] font-mono tracking-widest text-neutral-500">
          ACTIVE & HISTORIC TRANSFER QUEUES
        </div>

        {activeTransfers.length === 0 ? (
          <div className="text-center py-6 bg-neutral-950/40 border border-neutral-850 rounded-xl" id="transfers-empty">
            <ShieldEllipsis className="w-5 h-5 text-neutral-700 mx-auto mb-1.5" />
            <p className="text-[11px] font-medium text-neutral-500 uppercase">Queue Empty</p>
            <p className="text-[9px] text-neutral-600 font-mono">Perform drop or select a file to queue packets.</p>
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[220px] overflow-y-auto pr-1" id="transfers-list">
            {activeTransfers.map((tx) => {
              const isSending = tx.direction === 'sending';
              const pct = tx.meta.totalChunks > 0 
                ? Math.min(100, Math.round((tx.chunksReceived / tx.meta.totalChunks) * 100)) 
                : 0;

              return (
                <div
                  key={tx.meta.transferId}
                  id={`transfer-card-${tx.meta.transferId}`}
                  className="bg-neutral-950 border border-neutral-850 rounded-xl p-3 flex flex-col relative overflow-hidden"
                >
                  <div className="flex items-start justify-between gap-3 relative z-10">
                    <div className="p-2 bg-neutral-900 border border-neutral-800 rounded-lg flex items-center justify-center">
                      <File className={`w-4 h-4 ${isSending ? 'text-emerald-400' : 'text-blue-400'}`} />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-neutral-200 truncate" title={tx.meta.fileName}>
                        {tx.meta.fileName}
                      </div>
                      <div className="text-[10px] text-neutral-500 font-mono flex flex-wrap gap-x-2">
                        <span>{formatBytes(tx.meta.fileSize)}</span>
                        <span>•</span>
                        <span className="uppercase">
                          {isSending ? `▶ SENDING TO ${recipient.name}` : `◀ RECEIVING FROM ${recipient.name}`}
                        </span>
                      </div>
                    </div>

                    {/* Status Badge */}
                    <div className="text-right">
                      <span className={`text-[9px] font-mono px-2 py-0.5 rounded font-bold uppercase ${
                        tx.status === 'completed' ? 'bg-emerald-950 border border-emerald-800 text-emerald-400' :
                        tx.status === 'rejected' ? 'bg-rose-950 border border-rose-900 text-rose-400' :
                        tx.status === 'cancelled' ? 'bg-neutral-800 border border-neutral-700 text-neutral-400' :
                        tx.status === 'transferring' ? 'bg-blue-950 border border-blue-900 text-blue-400 animate-pulse' :
                        'bg-amber-950 border border-amber-900 text-amber-500'
                      }`}>
                        {tx.status}
                      </span>
                    </div>
                  </div>

                  {/* Pending Approval Controls */}
                  {tx.status === 'pending' && !isSending && (
                    <div className="mt-3 flex gap-2 relative z-10" id="transfer-request-controls">
                      <button
                        onClick={() => onRespondToTransfer(tx.meta.transferId, true)}
                        className="cursor-pointer flex-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg py-1.5 text-[11px] font-bold transition-colors flex items-center justify-center gap-1.5"
                      >
                        <HardDriveDownload className="w-3.5 h-3.5" />
                        ACCEPT OFF_STREAM
                      </button>
                      <button
                        onClick={() => onRespondToTransfer(tx.meta.transferId, false)}
                        className="cursor-pointer bg-neutral-900 hover:bg-neutral-850 hover:text-rose-400 border border-neutral-800 text-neutral-400 rounded-lg px-3 py-1.5 text-[11px] font-bold transition-colors"
                      >
                        REJECT
                      </button>
                    </div>
                  )}

                  {/* Transfer Action details (Progress bar + Speeds) */}
                  {(tx.status === 'transferring' || tx.status === 'completed') && (
                    <div className="mt-3 relative z-10">
                      <div className="flex justify-between items-center text-[10px] font-mono text-neutral-400 mb-1">
                        <div>
                          {tx.status === 'transferring' && tx.speedSecBytes && tx.speedSecBytes > 0
                            ? `SPEED: ${formatBytes(tx.speedSecBytes)}/s`
                            : 'COMPLETED'}
                        </div>
                        <div>
                          {tx.status === 'transferring'
                            ? `CHUNK: ${tx.chunksReceived} / ${tx.meta.totalChunks} (${pct}%)`
                            : `CHUNKS RECEIVED: ${tx.chunksReceived}`}
                        </div>
                      </div>

                      {/* Progress meter line */}
                      <div className="w-full h-1.5 bg-neutral-900 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            tx.status === 'completed' ? 'bg-emerald-500' : 'bg-blue-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      {/* Completed download trigger / Interruption controls */}
                      <div className="flex justify-between items-center mt-2.5">
                        {tx.status === 'transferring' ? (
                          <button
                            onClick={() => onCancelTransfer(tx.meta.transferId)}
                            className="cursor-pointer flex items-center gap-1.5 text-[10px] text-rose-400 hover:text-rose-300 font-mono uppercase bg-neutral-900/65 border border-neutral-800 hover:border-rose-900 px-2 py-0.5 rounded transition-colors"
                          >
                            <Ban className="w-3 h-3" />
                            INTERRUPT TRANSMISSION
                          </button>
                        ) : tx.status === 'completed' && !isSending ? (
                          <button
                            onClick={() => triggerDownload(tx)}
                            className="cursor-pointer w-full flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg py-1.5 text-xs font-bold transition-colors shadow-[0_0_8px_rgba(16,185,129,0.3)]"
                          >
                            <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                            DOWNLOAD SECURED DECRYPTED FILE
                          </button>
                        ) : tx.status === 'completed' && isSending ? (
                          <div className="text-[10px] font-mono text-emerald-400 flex items-center gap-1 justify-end w-full uppercase">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            File sent successfully
                          </div>
                        ) : null}
                      </div>
                    </div>
                  )}

                  {/* Rejected, Cancelled, or Failed state notifications */}
                  {(tx.status === 'rejected' || tx.status === 'cancelled' || tx.status === 'failed') && (
                    <div className="mt-2 text-[10px] font-mono flex items-center gap-1.5 ${tx.status === 'failed' ? 'text-rose-400' : 'text-neutral-500'} relative z-10 uppercase">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {tx.status === 'rejected' ? 'TRANSFER REJECTED BY HOST' : 'TRANSFER TERMINATED'}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
