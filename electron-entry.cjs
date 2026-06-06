/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

const { app, BrowserWindow, dialog } = require('electron');
const path = require('path');
const { spawn } = require('child_process');

let serverProcess = null;
let mainWindow = null;

function createServerAndWindow() {
  console.log('[LANSec Share] Initiating server process bootstrapper...');
  
  const isPackaged = app.isPackaged;
  
  // Decide entry point: bundled .cjs in build, or tsx direct in developer mode
  let proc;
  let args = [];
  
  if (isPackaged) {
    const serverPath = path.join(__dirname, 'dist', 'server.cjs');
    // Run bundled production Node server
    proc = 'node';
    args = [serverPath];
  } else {
    const serverPath = path.join(__dirname, 'server.ts');
    // Run direct TypeScript development server via tsx
    proc = 'npx';
    args = ['tsx', serverPath];
  }

  serverProcess = spawn(proc, args, {
    env: { ...process.env, NODE_ENV: isPackaged ? 'production' : 'development' },
    shell: true
  });

  serverProcess.stdout.on('data', (data) => {
    const output = data.toString();
    console.log(`[Server Out] ${output.trim()}`);
    
    // Once Express outputs the listen status, launch window
    if (!mainWindow && (output.includes('Server running') || output.includes('LocalNet Hub'))) {
      buildWindow();
    }
  });

  serverProcess.stderr.on('data', (data) => {
    console.error(`[Server Err] ${data.toString().trim()}`);
  });

  // Extra launch safety buffer in case console output is buffered
  setTimeout(() => {
    if (!mainWindow) {
      console.log('[LANSec Share] Safety timeout elapsed. Opening Window viewport...');
      buildWindow();
    }
  }, 2200);
}

function buildWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 820,
    minWidth: 800,
    minHeight: 600,
    title: 'LANSec Share - Secure Offline Local Exchange',
    backgroundColor: '#0a0a0a',
    show: false, // build first, then show on content-ready to avoid flicker
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  });

  // Point viewport inside our sandboxed Express port
  mainWindow.loadURL('http://localhost:3000');
  
  // Hide native title menu strip on Windows/Linux for customized full viewport look
  mainWindow.setMenuBarVisibility(false);

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createServerAndWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      buildWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  if (serverProcess) {
    console.log('[LANSec Share] Terminating local server instance...');
    serverProcess.kill();
  }
});
