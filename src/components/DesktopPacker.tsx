/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Laptop, Monitor, Terminal, Cpu, CheckCircle2, ChevronRight, Copy, HelpCircle, HardDrive, AlertCircle } from 'lucide-react';

export default function DesktopPacker() {
  const [copiedSection, setCopiedSection] = useState<string | null>(null);

  const copyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSection(id);
    setTimeout(() => setCopiedSection(null), 2000);
  };

  const getCommandLine = (os: 'win' | 'mac') => {
    if (os === 'win') {
      return `npm install\nnpm run build\nnpm run package:win`;
    }
    return `npm install\nnpm run build\nnpm run package:mac`;
  };

  const packageJsonAdditions = `"scripts": {
  ...
  "desktop": "electron electron-entry.cjs",
  "package:win": "electron-builder --win portable",
  "package:mac": "electron-builder --mac dmg"
},
"build": {
  "appId": "com.lansec.share",
  "productName": "LANSecShare",
  "directories": {
    "output": "dist-desktop"
  },
  "files": [
    "dist/**/*",
    "electron-entry.cjs",
    "package.json"
  ]
}`;

  return (
    <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-5 font-mono text-xs text-neutral-350 space-y-5" id="desktop-packer-panel">
      
      {/* Header Info */}
      <div className="flex items-center justify-between pb-3 border-b border-neutral-800/60" id="packer-header">
        <div className="flex items-center gap-2">
          <Cpu className="w-5 h-5 text-emerald-400 animate-pulse" />
          <div>
            <h2 className="text-sm font-semibold tracking-wider text-neutral-200 uppercase">PORTABLE APP PORTAL</h2>
            <p className="text-[10px] text-neutral-500">STANDALONE WIN/MAC EXECUTABLE GENERATION</p>
          </div>
        </div>
        <span className="text-[9px] bg-neutral-950 border border-neutral-850 px-2 py-0.5 rounded text-indigo-400 font-bold uppercase">
          ELECTRON INTEGRATION READY
        </span>
      </div>

      <div className="bg-emerald-950/20 border border-emerald-900/40 p-4 rounded-xl space-y-2 text-xs leading-relaxed" id="packer-quick-fact">
        <div className="flex items-center gap-1.5 text-emerald-400 font-bold">
          <CheckCircle2 className="w-4 h-4" />
          NO-INSTALLATION WEB ACCESS IS AUTOMATICALLY SUPPORTED!
        </div>
        <p className="text-neutral-400 text-[11px] leading-relaxed">
          Before building an binary executive, remember: <strong className="text-neutral-200 font-semibold">only one user needs to run the application code</strong>! Any other device on the same local network (such as Windows, macOS, Android, Linux, iOS, or smart TVs) can join instantly simply by opening your workstation's IP address (e.g. <span className="text-emerald-400">http://192.168.x.x:3000</span>) in their standard web browser!
        </p>
      </div>

      {/* Packaging Steps */}
      <div className="space-y-4" id="packer-steps-container">
        <div className="text-[10px] uppercase font-mono tracking-wider text-neutral-500 font-bold">
          HOW TO COMPILE YOUR PORTABLE WINDOWS/MAC BINARY (.EXE / .APP)
        </div>

        {/* Step 1: Export Code */}
        <div className="space-y-2 border-l border-emerald-800/40 pl-3.5 relative" id="step-export">
          <div className="absolute -left-[5px] top-1.5 w-2 h-2 rounded-full bg-emerald-500" />
          <h3 className="text-neutral-200 font-semibold text-xs flex items-center gap-1">
            <span>STEP 1: Export Project Files</span>
          </h3>
          <p className="text-neutral-400 text-[11px] leading-relaxed">
            Click the <strong className="text-neutral-200">Settings</strong> icon in the top right corner of the AI Studio interface and select <strong className="text-neutral-200">Export as ZIP</strong>. Extract the downloaded ZIP file to any directory on your computer.
          </p>
        </div>

        {/* Step 2: CLI build commands */}
        <div className="space-y-2 border-l border-emerald-800/40 pl-3.5 relative" id="step-compile">
          <div className="absolute -left-[5px] top-1.5 w-2 h-2 rounded-full bg-emerald-500" />
          <h3 className="text-neutral-200 font-semibold text-xs flex items-center gap-1">
            <span>STEP 2: Single-Command Compilation</span>
          </h3>
          <p className="text-neutral-400 text-[11px] leading-relaxed">
            Open your terminal or PowerShell, change directory to the extracted project folder, and execute the respective pipeline below:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            {/* Windows executable recipe */}
            <div className="bg-neutral-950 border border-neutral-850 rounded-xl p-3 flex flex-col justify-between" id="recipe-win">
              <div className="flex items-center justify-between mb-2">
                <span className="flex items-center gap-1 text-sky-400 font-semibold text-[10px]">
                  <Monitor className="w-3.5 h-3.5" /> Windows Executable (.exe)
                </span>
                <button
                  onClick={() => copyText(getCommandLine('win'), 'win-cmd')}
                  className="cursor-pointer text-[9px] font-mono text-neutral-500 hover:text-emerald-400 flex items-center gap-1"
                >
                  {copiedSection === 'win-cmd' ? 'COPIED ✓' : <span className="flex items-center gap-1"><Copy className="w-3 h-3" /> COPY</span>}
                </button>
              </div>
              <pre className="text-[10px] text-neutral-400 bg-neutral-900/60 p-2 rounded border border-neutral-850 font-mono mt-1 w-full overflow-x-auto select-all leading-relaxed whitespace-pre font-medium">
                {getCommandLine('win')}
              </pre>
            </div>

            {/* macOS executable recipe */}
            <div className="bg-neutral-950 border border-neutral-850 rounded-xl p-3 flex flex-col justify-between" id="recipe-mac">
              <div className="flex items-center justify-between mb-2">
                <span className="flex items-center gap-1 text-indigo-400 font-semibold text-[10px]">
                  <Laptop className="w-3.5 h-3.5" /> macOS Portable App (.dmg/.app)
                </span>
                <button
                  onClick={() => copyText(getCommandLine('mac'), 'mac-cmd')}
                  className="cursor-pointer text-[9px] font-mono text-neutral-500 hover:text-emerald-400 flex items-center gap-1"
                >
                  {copiedSection === 'mac-cmd' ? 'COPIED ✓' : <span className="flex items-center gap-1"><Copy className="w-3 h-3" /> COPY</span>}
                </button>
              </div>
              <pre className="text-[10px] text-neutral-400 bg-neutral-900/60 p-2 rounded border border-neutral-850 font-mono mt-1 w-full overflow-x-auto select-all leading-relaxed whitespace-pre font-medium">
                {getCommandLine('mac')}
              </pre>
            </div>
          </div>
        </div>

        {/* Step 3: Run Standalone */}
        <div className="space-y-2 border-l border-emerald-800/40 pl-3.5 relative" id="step-run">
          <div className="absolute -left-[5px] top-1.5 w-2 h-2 rounded-full bg-emerald-500" />
          <h3 className="text-neutral-200 font-semibold text-xs">
            STEP 3: Access Standalone App
          </h3>
          <p className="text-neutral-400 text-[11px] leading-relaxed">
            The compilation engine will output your standalone desktop setup inside the directory <strong className="text-emerald-400">/dist-desktop/</strong>. You can distribute this single package folder to any Windows or macOS devices off-internet!
          </p>
        </div>
      </div>

      {/* Under-the-hood settings log block */}
      <div className="mt-4 pt-4 border-t border-neutral-800/60 space-y-2" id="packer-json-box">
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-neutral-500 flex items-center gap-1 font-bold">
            <Terminal className="w-3.5 h-3.5" /> PRE-CONFIGURED METADATA (package.json additions)
          </span>
          <button
            onClick={() => copyText(packageJsonAdditions, 'pj')}
            className="cursor-pointer text-[9px] text-neutral-500 hover:text-emerald-500 flex items-center gap-1"
          >
            {copiedSection === 'pj' ? 'COPIED ✓' : <span className="flex items-center gap-1"><Copy className="w-3 h-3" /> COPY BLOCK</span>}
          </button>
        </div>
        <pre className="text-[9px] text-neutral-500 bg-neutral-950 p-3 rounded-lg border border-neutral-850 overflow-x-auto max-h-[140px] whitespace-pre select-text">
          {packageJsonAdditions}
        </pre>
      </div>

      {/* Advisory section */}
      <div className="bg-neutral-950 p-3 rounded-lg border border-neutral-850/60 flex gap-2" id="packer-advisory">
        <AlertCircle className="w-4 h-4 text-neutral-500 shrink-0 mt-0.5" />
        <div className="text-[10px] text-neutral-500 leading-normal font-sans">
          <strong>Cryptographic Safety Note:</strong> Decryption keys are stored inside local client-side memory spaces and enciphered using temporary peer seeds. When generating a standalone installer, no servers outside the local sub-network will ever have access to messages or transferred variables.
        </div>
      </div>

    </div>
  );
}
