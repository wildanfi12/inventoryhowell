'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const artifactDir = 'C:\\Users\\USER\\.gemini\\antigravity\\brain\\47f9ee7d-2113-4f3a-87e6-44500dd3548c';
const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const tempProfile = path.join(require('os').tmpdir(), 'chrome-cdp-branchfix-' + Date.now());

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
  const cdpPort = 9370;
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

    const client = new CdpClient(version[0].webSocketDebuggerUrl);
    await client.connect();
    await client.send('Page.enable');
    await client.send('Runtime.enable');

    await sleep(3500);

    // 1. Check Purchase Order page
    await client.send('Runtime.evaluate', { expression: `document.querySelector('button[data-page="shipments"]')?.click()` });
    await sleep(1500);

    const poCheck = await client.send('Runtime.evaluate', {
      expression: `(() => {
        const rows = [...document.querySelectorAll('tbody tr')].slice(0, 10).map(tr => {
          const tds = tr.querySelectorAll('td');
          return { po: tds[0]?.querySelector('strong')?.textContent?.trim(), customer: tds[1]?.querySelector('strong')?.textContent?.trim(), addr: tds[2]?.textContent?.trim().slice(0, 45) };
        });
        const badRows = [...document.querySelectorAll('tbody tr')].filter(tr => (tr.querySelectorAll('td')[1]?.querySelector('strong')?.textContent || '').includes('Jingga')).length;
        return { total: document.querySelectorAll('tbody tr').length, badJinggaRows: badRows, sample: rows };
      })()`,
      returnByValue: true
    });
    console.log('Purchase Order Page Check:', JSON.stringify(poCheck.result?.value, null, 2));
    const shotPo = await client.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'live-branchfix-po.png'), Buffer.from(shotPo.data, 'base64'));

    // 2. Test Create PO modal form fields (open, change branch, check companyName & address, then close without saving)
    await client.send('Runtime.evaluate', { expression: `document.querySelector('button[data-action="add-purchase-order"]')?.click()` });
    await sleep(800);
    const modalCheck = await client.send('Runtime.evaluate', {
      expression: `(() => {
        const storeSel = document.querySelector('#poStore');
        const compInput = document.querySelector('#poCompanyName');
        const addrInput = document.querySelector('#poAddress');
        const initial = {
          storeVal: storeSel?.value,
          companyVal: compInput?.value,
          addrVal: addrInput?.value?.slice(0, 40),
          labels: [...document.querySelectorAll('.po-header-grid label')].map(l => l.childNodes[0]?.nodeValue?.trim())
        };
        if (storeSel) {
          storeSel.value = '21';
          storeSel.dispatchEvent(new Event('change', { bubbles: true }));
        }
        const afterChange = {
          storeVal: storeSel?.value,
          companyVal: compInput?.value,
          addrVal: addrInput?.value?.slice(0, 50)
        };
        document.querySelector('#modalCancel')?.click();
        return { initial, afterChange };
      })()`,
      returnByValue: true
    });
    console.log('Create PO Form Check:', JSON.stringify(modalCheck.result?.value, null, 2));
    await sleep(500);

    // 3. Check Gudang -> Riwayat surat jalan
    await client.send('Runtime.evaluate', { expression: `document.querySelector('button[data-page="warehouse"]')?.click()` });
    await sleep(1500);

    const whCheck = await client.send('Runtime.evaluate', {
      expression: `(() => {
        const rows = [...document.querySelectorAll('.warehouse-dispatches tbody tr')].slice(0, 10).map(tr => {
          const tds = tr.querySelectorAll('td');
          return { sj: tds[0]?.querySelector('strong')?.textContent?.trim(), customer: tds[1]?.querySelector('strong')?.textContent?.trim() };
        });
        const badRows = [...document.querySelectorAll('.warehouse-dispatches tbody tr')].filter(tr => (tr.querySelectorAll('td')[1]?.querySelector('strong')?.textContent || '').includes('Jingga')).length;
        return { total: document.querySelectorAll('.warehouse-dispatches tbody tr').length, badJinggaRows: badRows, sample: rows };
      })()`,
      returnByValue: true
    });
    console.log('Gudang Riwayat Surat Jalan Check:', JSON.stringify(whCheck.result?.value, null, 2));
    const shotWh = await client.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(artifactDir, 'live-branchfix-gudang.png'), Buffer.from(shotWh.data, 'base64'));

    // 4. Check printed waybill DATA PENERIMA (Nama perusahaan + Cabang / customer)
    await client.send('Runtime.evaluate', {
      expression: `(() => {
        const origCreate = document.createElement.bind(document);
        document.createElement = function(tag) {
          const el = origCreate(tag);
          if (String(tag).toLowerCase() === 'iframe') {
            setTimeout(() => { if (el.contentWindow) el.contentWindow.print = () => {}; }, 0);
          }
          return el;
        };
        document.querySelector('button[data-action="print-waybill"]')?.click();
      })()`
    });
    await sleep(600);
    await client.send('Runtime.evaluate', { expression: `document.querySelector('#modalSubmit')?.click()` });
    await sleep(1200);

    const waybillCheck = await client.send('Runtime.evaluate', {
      expression: `(() => {
        const frame = [...document.querySelectorAll('iframe')].at(-1);
        if (!frame || !frame.contentDocument) return { error: 'no frame' };
        const groups = [...frame.contentDocument.querySelectorAll('.meta-group')];
        const recipient = groups[1];
        const pairs = {};
        if (recipient) {
          const spans = recipient.querySelectorAll('span');
          const strongs = recipient.querySelectorAll('strong');
          spans.forEach((sp, i) => { pairs[sp.textContent.trim()] = strongs[i]?.textContent?.trim(); });
        }
        return { title: frame.contentDocument.title, recipientMeta: pairs };
      })()`,
      returnByValue: true
    });
    console.log('Printed Waybill DATA PENERIMA Check:', JSON.stringify(waybillCheck.result?.value, null, 2));

    client.close();
  } finally {
    try { chrome.kill(); } catch (e) {}
    try { fs.rmSync(tempProfile, { recursive: true, force: true }); } catch (e) {}
  }
}

run().catch(err => { console.error(err); process.exit(1); });
