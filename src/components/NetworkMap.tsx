/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Laptop, Smartphone, Monitor, ShieldCheck, Wifi, RefreshCw } from 'lucide-react';
import { Peer } from '../types';

interface NetworkMapProps {
  peers: Peer[];
  selectedPeerId: string | null;
  onSelectPeer: (peerId: string) => void;
  localPeer: { id: string; name: string; ip: string } | null;
}

export default function NetworkMap({ peers, selectedPeerId, onSelectPeer, localPeer }: NetworkMapProps) {
  const [pulse, setPulse] = useState(true);

  // Toggle visual radar pulses
  useEffect(() => {
    const interval = setInterval(() => {
      setPulse((p) => !p);
    }, 2800);
    return () => clearInterval(interval);
  }, []);

  const getOSIcon = (os: string) => {
    switch (os) {
      case 'Windows':
        return <Monitor className="w-5 h-5 text-blue-400" id="icon-windows" />;
      case 'macOS':
        return <Laptop className="w-5 h-5 text-gray-300" id="icon-macos" />;
      case 'Linux':
        return <Monitor className="w-5 h-5 text-orange-400" id="icon-linux" />;
      case 'Android':
        return <Smartphone className="w-5 h-5 text-green-400" id="icon-android" />;
      case 'iOS':
        return <Smartphone className="w-5 h-5 text-rose-400" id="icon-ios" />;
      default:
        return <Laptop className="w-5 h-5 text-gray-400" id="icon-unknown" />;
    }
  };

  return (
    <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-5 relative overflow-hidden" id="netmap-container">
      {/* Background Radar Lines */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.03]">
        <div className={`w-96 h-96 rounded-full border border-white transition-all duration-[2800ms] ease-out ${pulse ? 'scale-110 opacity-100' : 'scale-50 opacity-10'}`} />
        <div className="absolute w-[24rem] h-[24rem] rounded-full border border-white" />
        <div className="absolute w-[16rem] h-[16rem] rounded-full border border-white" />
        <div className="absolute w-[8rem] h-[8rem] rounded-full border border-white" />
        {/* Radar Crosshairs */}
        <div className="absolute h-full w-[1px] bg-white" />
        <div className="absolute w-full h-[1px] bg-white" />
      </div>

      <div className="flex justify-between items-center mb-4 relative z-10">
        <div className="flex items-center gap-2">
          <Wifi className="w-5 h-5 text-emerald-400 animate-pulse" id="netmap-wifi" />
          <h2 className="text-sm font-semibold tracking-wide text-neutral-200">LOCAL AREA NETWORK RADAR</h2>
        </div>
        <div className="flex items-center gap-2 bg-neutral-800 border border-neutral-700 px-2.5 py-1 rounded text-xs text-neutral-400 font-mono">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          OFFLINE SECURE
        </div>
      </div>

      {localPeer && (
        <div className="mb-6 p-3 bg-neutral-950 border border-neutral-800/80 rounded-lg flex items-center justify-between" id="netmap-local-display">
          <div>
            <div className="text-[10px] text-neutral-500 font-mono">YOUR DEVICE ADDRESS</div>
            <div className="text-xs font-semibold text-neutral-200 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
              {localPeer.name}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] text-neutral-500 font-mono">LAN IP</div>
            <div className="text-xs font-mono font-medium text-neutral-400">{localPeer.ip}</div>
          </div>
        </div>
      )}

      {/* Peer Grid & Discovery */}
      <div className="min-h-[220px] flex flex-col justify-center items-center relative z-10" id="netmap-inner-zone">
        {peers.length === 0 ? (
          <div className="text-center max-w-sm px-4 py-6" id="netmap-empty-state">
            <div className="mx-auto w-12 h-12 rounded-full bg-neutral-800 border border-neutral-700 flex items-center justify-center mb-3 animate-spin duration-3000">
              <RefreshCw className="w-6 h-6 text-neutral-400" />
            </div>
            <p className="text-xs font-semibold text-neutral-300 mb-1">SCANNING FOR DEVICESS ON LOCAL WIFI...</p>
            <p className="text-xs text-neutral-500 leading-relaxed">
              Open this application on another device (phone, laptop, tablet) connected to the same Wi-Fi network to start exchanging secure data.
            </p>
            <div className="mt-4 p-2 bg-neutral-950 border border-neutral-800 text-[10px] font-mono rounded text-neutral-400 break-all select-all cursor-pointer">
              {window.location.origin}
            </div>
            <p className="text-[9px] text-neutral-600 mt-1">Copy and open this link on another local device</p>
          </div>
        ) : (
          <div className="w-full grid grid-cols-2 md:grid-cols-3 gap-3" id="netmap-peers-grid">
            {peers.map((peer) => {
              const isSelected = selectedPeerId === peer.id;
              return (
                <button
                  key={peer.id}
                  id={`peer-node-${peer.id}`}
                  onClick={() => onSelectPeer(peer.id)}
                  className={`relative flex flex-col items-start p-4 rounded-xl border text-left transition-all duration-200 outline-none hover:border-neutral-700 hover:bg-neutral-800/40 ${
                    isSelected
                      ? 'border-emerald-500 bg-emerald-950/20 shadow-[0_0_12px_rgba(16,185,129,0.12)]'
                      : 'border-neutral-800 bg-neutral-950'
                  }`}
                >
                  <div className="flex items-center justify-between w-full mb-2">
                    <div className="p-2 bg-neutral-900 border border-neutral-800 rounded-lg">
                      {getOSIcon(peer.os)}
                    </div>
                    <span className="text-[10px] bg-neutral-800 font-mono text-neutral-400 px-1.5 py-0.5 rounded">
                      {peer.os}
                    </span>
                  </div>

                  <div className="truncate w-full font-sans text-xs font-semibold text-neutral-200 mb-0.5">
                    {peer.name}
                  </div>
                  <div className="truncate w-full text-[10px] font-mono text-neutral-500">
                    IP: {peer.ip}
                  </div>
                  <div className="truncate w-full text-[9px] font-mono text-neutral-600 mt-1 uppercase">
                    {peer.browser}
                  </div>

                  {isSelected && (
                    <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-emerald-500" />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-4 pt-3 border-t border-neutral-800/60 flex items-center justify-between text-[10px] text-neutral-500 font-mono relative z-10" id="netmap-footer">
        <div>SUB-NETWORK SPACE: ACTIVE</div>
        <div>PEERS ONLINE: {peers.length}</div>
      </div>
    </div>
  );
}
