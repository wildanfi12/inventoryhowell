'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const tempProfile = path.join(require('os').tmpdir(), 'chrome-cdp-dbg-' + Date.now());
const sleep = ms => new Promise(r => setTimeout(r, ms));
const fetchJson = url => new Promise((res, rej) => http.get(url, r => { let d=''; r.on('data', c=>d+=c); r.on('end', ()=>res(JSON.parse(d))); }).on('error', rej));

class CdpClient {
  constructor(wsUrl) { this.ws = new WebSocket(wsUrl); this.id = 1; this.pending = new Map(); this.events = []; }
  async connect() {
    return new Promise((res, rej) => {
      this.ws.onopen = res; this.ws.onerror = rej;
      this.ws.onmessage = e => {
        const m = JSON.parse(e.data);
        if (m.id && this.pending.has(m.id)) {
          const { resolve, reject } = this.pending.get(m.id); this.pending.delete(m.id);
          if (m.error) reject(new Error(m.error.message)); else resolve(m.result);
        } else if (m.method) {
          this.events.push(m);
        }
      };
    });
  }
  send(method, params = {}) { return new Promise((res, rej) => { const id = this.id++; this.pending.set(id, { resolve: res, reject: rej }); this.ws.send(JSON.stringify({ id, method, params })); }); }
  close() { try { this.ws.close(); } catch {} }
}

async function run() {
  const port = 9375;
  const chrome = spawn(chromePath, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${tempProfile}`, '--window-size=1440,900', 'https://inventory.howellcable.site/']);
  try {
    let list;
    for (let i = 0; i < 40; i++) {
      await sleep(300);
      try { list = await fetchJson(`http://127.0.0.1:${port}/json/list`); if (list?.length) break; } catch {}
    }
    const client = new CdpClient(list[0].webSocketDebuggerUrl);
    await client.connect();
    await client.send('Page.enable');
    await client.send('Runtime.enable');
    await client.send('Log.enable');
    await sleep(3500);

    const artifactDir = 'C:\\Users\\USER\\.gemini\\antigravity\\brain\\47f9ee7d-2113-4f3a-87e6-44500dd3548c';
    const pages = ['dashboard', 'products', 'stores', 'shipments', 'warehouse', 'inventory', 'sales', 'returns', 'reports', 'settings'];
    for (const p of pages) {
      const beforeEvents = client.events.length;
      await client.send('Runtime.evaluate', { expression: `document.querySelector('button[data-page="${p}"]')?.click()` });
      await sleep(900);
      const res = await client.send('Runtime.evaluate', {
        expression: `(() => {
          const text = document.querySelector('main')?.innerText || document.body.innerText || '';
          const failed = text.includes('belum dapat dimuat');
          const rows = document.querySelectorAll('tbody tr').length;
          return { failed, rows, title: document.querySelector('main h1')?.textContent?.trim() || '' };
        })()`,
        returnByValue: true
      });
      if (p === 'shipments' || p === 'warehouse') {
        const shot = await client.send('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(path.join(artifactDir, `live-fixed-${p}-20261211.png`), Buffer.from(shot.data, 'base64'));
      }
      const newErrors = client.events.slice(beforeEvents).filter(e =>
        e.method === 'Runtime.exceptionThrown' ||
        (e.method === 'Runtime.consoleAPICalled' && (e.params.type === 'error' || e.params.type === 'warning'))
      ).map(e => e.method === 'Runtime.exceptionThrown'
        ? e.params.exceptionDetails
        : e.params.args.map(a => a.value || a.description).join(' ')
      );
      console.log(`PAGE [${p}]:`, res.result?.value, newErrors.length ? { errors: newErrors } : '');
    }
    client.close();
  } finally {
    try { chrome.kill(); } catch {}
    try { fs.rmSync(tempProfile, { recursive: true, force: true }); } catch {}
  }
}
run().catch(e => { console.error(e); process.exit(1); });
