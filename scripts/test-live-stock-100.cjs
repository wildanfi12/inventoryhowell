'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const artifactDir = 'C:\\Users\\USER\\.gemini\\antigravity\\brain\\47f9ee7d-2113-4f3a-87e6-44500dd3548c';
const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const tempProfile = path.join(require('os').tmpdir(), 'chrome-cdp-profile-' + Date.now());

async function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
function fetchJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 1;
    this.pending = new Map();
  }
  async connect() {
    return new Promise((resolve, reject) => {
      this.ws.onopen = () => resolve();
      this.ws.onerror = reject;
      this.ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.id && this.pending.has(msg.id)) {
          const { resolve, reject } = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          if (msg.error) reject(new Error(msg.error.message));
          else resolve(msg.result);
        }
      };
    });
  }
  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = this.id++;
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() { try { this.ws.close(); } catch(e){} }
}

async function run() {
  const cdpPort = 9361;
  const chrome = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${tempProfile}`,
    '--window-size=1440,900',
    'https://inventory.howellcable.site/'
  ]);

  try {
    let version = null;
    for (let i = 0; i < 40; i++) {
      await sleep(300);
      try {
        version = await fetchJson(`http://127.0.0.1:${cdpPort}/json/list`);
        if (version && version.length > 0) break;
      } catch (e) {}
    }

    const pageWs = version[0].webSocketDebuggerUrl;
    const client = new CdpClient(pageWs);
    await client.connect();

    await client.send('Page.enable');
    await client.send('Runtime.enable');

    console.log('Waiting for initial load and sync...');
    await sleep(3000);

    // 1. Navigate to Stok & Opname via button[data-page="inventory"]
    console.log('Navigating to Stok & Opname...');
    await client.send('Runtime.evaluate', {
      expression: `document.querySelector('button[data-page="inventory"]')?.click()`
    });
    await sleep(2000);

    const stockOpnameDetails = await client.send('Runtime.evaluate', {
      expression: `
        (() => {
          const title = document.querySelector('h1')?.textContent;
          const rows = [...document.querySelectorAll('tbody tr')].slice(0, 10).map(tr => {
            const cells = [...tr.querySelectorAll('td')].map(td => td.textContent.trim().replace(/\\s+/g, ' '));
            return cells;
          });
          return {
            title,
            rowCount: document.querySelectorAll('tbody tr').length,
            rows
          };
        })()
      `,
      returnByValue: true
    });
    console.log('Stok & Opname Details:', JSON.stringify(stockOpnameDetails.result?.value, null, 2));

    const shot1 = await client.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'live-stock-100-opname-verified.png'), Buffer.from(shot1.data, 'base64'));
    console.log('Saved screenshot: live-stock-100-opname-verified.png');

    // 2. Navigate to Gudang via button[data-page="warehouse"]
    console.log('Navigating to Gudang...');
    await client.send('Runtime.evaluate', {
      expression: `document.querySelector('button[data-page="warehouse"]')?.click()`
    });
    await sleep(2000);

    const warehouseDetails = await client.send('Runtime.evaluate', {
      expression: `
        (() => {
          const title = document.querySelector('h1')?.textContent;
          const kpis = [...document.querySelectorAll('.stat-card, .metric-card, .card')].map(c => c.textContent.trim().replace(/\\s+/g, ' '));
          return { title, kpis: kpis.slice(0, 4) };
        })()
      `,
      returnByValue: true
    });
    console.log('Gudang Details:', JSON.stringify(warehouseDetails.result?.value, null, 2));

    const shot2 = await client.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'live-stock-100-gudang-verified.png'), Buffer.from(shot2.data, 'base64'));
    console.log('Saved screenshot: live-stock-100-gudang-verified.png');

    // 3. Navigate to Pengaturan via button[data-page="settings"]
    console.log('Navigating to Pengaturan...');
    await client.send('Runtime.evaluate', {
      expression: `document.querySelector('button[data-page="settings"]')?.click()`
    });
    await sleep(2000);

    const settingsAuditRows = await client.send('Runtime.evaluate', {
      expression: `
        (() => {
          const rows = [...document.querySelectorAll('tbody tr')].slice(0, 5).map(tr => {
            const cells = [...tr.querySelectorAll('td')].map(td => td.textContent.trim().replace(/\\s+/g, ' '));
            return cells;
          });
          return {
            auditRowCount: document.querySelectorAll('tbody tr').length,
            rows
          };
        })()
      `,
      returnByValue: true
    });
    console.log('Pengaturan Audit Details:', JSON.stringify(settingsAuditRows.result?.value, null, 2));

    const shot3 = await client.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'live-stock-100-settings-verified.png'), Buffer.from(shot3.data, 'base64'));
    console.log('Saved screenshot: live-stock-100-settings-verified.png');

    client.close();
  } finally {
    try { chrome.kill(); } catch (e) {}
    try { fs.rmSync(tempProfile, { recursive: true, force: true }); } catch (e) {}
  }
}

run().catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});
