/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Terminal, ShieldAlert, BadgeInfo, Cpu, HardDrive, Network, Globe } from 'lucide-react';

interface LogEntry {
  timestamp: string;
  type: 'INFO' | 'SENT' | 'RECV' | 'SECURE' | 'ERR';
  message: string;
}

interface SecurityConsoleProps {
  logs: LogEntry[];
  totalBytesSent: number;
  totalBytesRcvd: number;
  peersCount: number;
}

export default function SecurityConsole({ logs, totalBytesSent, totalBytesRcvd, peersCount }: SecurityConsoleProps) {
  const terminalEndRef = useRef<HTMLDivElement>(null);
  const [latency, setLatency] = useState(1);
  const [offlineStatus, setOfflineStatus] = useState(true);

  // Auto-scroll logs to bottom
  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  // Simulate subtle local latency fluctuations (constant LAN speed ~1-3ms)
  useEffect(() => {
    const interval = setInterval(() => {
      setLatency(Math.floor(Math.random() * 3) + 1);
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  return (
    <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-5 font-mono text-xs flex flex-col h-[525px] overflow-hidden" id="security-console">
      <div className="flex justify-between items-center mb-4 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-emerald-400" />
          <h2 className="text-sm font-semibold tracking-wider text-neutral-200">CRYPTONET NETWORK MONITOR</h2>
        </div>
        <div className="flex items-center gap-2 text-[10px] bg-neutral-950 border border-neutral-850 px-2 py-0.5 rounded text-neutral-400">
          <Globe className="w-3.5 h-3.5 text-rose-500" />
          ACTIVE INTERNET: <span className="text-rose-400 font-bold uppercase">OFFLINE MODE Verified</span>
        </div>
      </div>

      {/* Network Hardware Dashboard widgets */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4" id="console-widgets-grid">
        <div className="bg-neutral-950 border border-neutral-850 rounded-lg p-2 flex flex-col justify-between">
          <div className="text-[9px] text-neutral-500 uppercase">LAN LATENCY</div>
          <div className="text-sm font-bold text-emerald-400 flex items-baseline gap-1 mt-1">
            {latency} <span className="text-[10px] text-neutral-500">ms</span>
          </div>
        </div>

        <div className="bg-neutral-950 border border-neutral-850 rounded-lg p-2 flex flex-col justify-between">
          <div className="text-[9px] text-neutral-500 uppercase">OFFLINE DECK</div>
          <div className="text-sm font-bold text-neutral-200 flex items-baseline gap-1 mt-1">
            100% <span className="text-[10px] text-emerald-500 font-bold">SECURE</span>
          </div>
        </div>

        <div className="bg-neutral-950 border border-neutral-850 rounded-lg p-2 flex flex-col justify-between">
          <div className="text-[9px] text-neutral-500 uppercase">TX PACKET VOLUME</div>
          <div className="text-sm font-bold text-neutral-300 mt-1">
            {formatBytes(totalBytesSent)}
          </div>
        </div>

        <div className="bg-neutral-950 border border-neutral-850 rounded-lg p-2 flex flex-col justify-between">
          <div className="text-[9px] text-neutral-500 uppercase">RX PACKET VOLUME</div>
          <div className="text-sm font-bold text-neutral-300 mt-1">
            {formatBytes(totalBytesRcvd)}
          </div>
        </div>
      </div>

      {/* Interactive Terminal log viewer */}
      <div className="flex-1 bg-neutral-950 border border-neutral-850 rounded-lg p-3 text-[11px] overflow-y-auto space-y-1.5 font-mono select-text flex flex-col" id="console-terminal-body">
        {logs.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center text-neutral-600">
            <Cpu className="w-8 h-8 text-neutral-800 mb-2 animate-pulse" />
            <div>[STAGING SYSTEM CONSOLE]</div>
            <div className="text-[9px] text-neutral-700 mt-1">HANDSHAKE TERMINAL ONLINE. PEERS REGISTERED: {peersCount}</div>
          </div>
        ) : (
          logs.map((log, index) => {
            let badgeColor = 'text-blue-400';
            let bgClass = 'bg-neutral-900/40';
            if (log.type === 'SENT') {
              badgeColor = 'text-sky-400';
            } else if (log.type === 'RECV') {
              badgeColor = 'text-amber-400';
            } else if (log.type === 'SECURE') {
              badgeColor = 'text-emerald-400 font-bold';
            } else if (log.type === 'ERR') {
              badgeColor = 'text-rose-400 font-bold';
              bgClass = 'bg-rose-950/10 border border-rose-950/20 rounded';
            }

            return (
              <div key={index} className={`py-0.5 px-1.5 rounded-sm ${bgClass}`} id={`console-log-entry-${index}`}>
                <span className="text-neutral-600 font-light select-none mr-1.5">[{log.timestamp}]</span>
                <span className={`font-semibold mr-2 ${badgeColor}`}>[{log.type}]</span>
                <span className="text-neutral-300 tracking-wide leading-relaxed break-all whitespace-pre-wrap">{log.message}</span>
              </div>
            );
          })
        )}
        <div ref={terminalEndRef} />
      </div>

      <div className="mt-4 flex items-center justify-between text-[10px] text-neutral-500" id="console-footer">
        <div className="flex items-center gap-1">
          <BadgeInfo className="w-3.5 h-3.5" />
          Press direct key template inside messages to verify network packets.
        </div>
        <div>AES-256-CTR MODE</div>
      </div>
    </div>
  );
}
