'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const artifactDir = 'C:\\Users\\USER\\.gemini\\antigravity\\brain\\47f9ee7d-2113-4f3a-87e6-44500dd3548c';
const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const tempProfile = path.join(require('os').tmpdir(), 'chrome-cdp-cf-' + Date.now());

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
  const cdpPort = 9365;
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

    console.log('Waiting for live site load...');
    await sleep(3500);

    // Navigate to Gudang
    await client.send('Runtime.evaluate', {
      expression: `document.querySelector('button[data-page="warehouse"]')?.click()`
    });
    await sleep(2000);

    // Find the button to print P826110892-72 (Summarecon Mall Bekasi) or P826110892-39
    const openModalRes = await client.send('Runtime.evaluate', {
      expression: `
        (() => {
          const btn = document.querySelector('button[data-action="print-waybill"][data-id="P826110892-72"]')
            || document.querySelector('button[data-action="print-waybill"][data-id="P826110892-39"]')
            || [...document.querySelectorAll('button[data-action="print-waybill"]')][0];
          if (!btn) return { found: false };
          btn.click();
          return { found: true, id: btn.dataset.id, dispatchIndex: btn.dataset.dispatchIndex };
        })()
      `,
      returnByValue: true
    });
    console.log('Clicked print button:', openModalRes.result?.value);
    await sleep(800);

    // Override print on any created iframe so it doesn't block or remove frame immediately
    // Then click #modalSubmit
    await client.send('Runtime.evaluate', {
      expression: `
        (() => {
          const origCreate = document.createElement.bind(document);
          document.createElement = function(tag) {
            const el = origCreate(tag);
            if (String(tag).toLowerCase() === 'iframe') {
              setTimeout(() => {
                if (el.contentWindow) {
                  el.contentWindow.print = function() {
                    window.__lastPrintedHtml = el.contentDocument.documentElement.outerHTML;
                  };
                }
              }, 0);
            }
            return el;
          };
          document.querySelector('#modalSubmit')?.click();
        })()
      `
    });
    await sleep(1500);

    // Inspect the print iframe measurements
    const metricsRes = await client.send('Runtime.evaluate', {
      expression: `
        (() => {
          const frame = [...document.querySelectorAll('iframe')].at(-1);
          if (!frame || !frame.contentDocument) return { error: 'No print iframe found' };
          const doc = frame.contentDocument;
          const body = doc.body;
          const sheet = doc.getElementById('waybillSheet');
          const meta = doc.querySelector('.meta');
          const table = doc.querySelector('.items');
          const sigLines = [...doc.querySelectorAll('.signature .line')];
          const addrEl = [...doc.querySelectorAll('.meta-group strong')].find(el => el.textContent.includes('Summarecon') || el.textContent.includes('Mall'));

          const sheetRect = sheet.getBoundingClientRect();
          const metaRect = meta.getBoundingClientRect();
          const tableRect = table.getBoundingClientRect();
          const addrRect = addrEl ? addrEl.getBoundingClientRect() : null;
          const lineRects = sigLines.map(l => l.getBoundingClientRect());

          return {
            title: doc.title,
            bodyWidth: body.offsetWidth,
            bodyHeight: body.offsetHeight,
            sheetScrollHeight: sheet.scrollHeight,
            sheetTransform: sheet.style.transform || 'none',
            sheetRect: { left: sheetRect.left, right: sheetRect.right, top: sheetRect.top, bottom: sheetRect.bottom, width: sheetRect.width, height: sheetRect.height },
            metaRect: { left: metaRect.left, right: metaRect.right, width: metaRect.width },
            tableRect: { left: tableRect.left, right: tableRect.right, width: tableRect.width },
            addrText: addrEl?.textContent,
            addrRect: addrRect ? { left: addrRect.left, right: addrRect.right, width: addrRect.width, scrollWidth: addrEl.scrollWidth, clientWidth: addrEl.clientWidth } : null,
            sigLinesCount: sigLines.length,
            sigLineBottom: lineRects[0]?.bottom,
            sigLineVisible: lineRects.every(r => r.width > 50 && r.bottom <= (139.7 * 96 / 25.4)),
            html: doc.documentElement.outerHTML
          };
        })()
      `,
      returnByValue: true
    });

    const m = metricsRes.result?.value;
    const htmlContent = m?.html;
    if (m) delete m.html;
    console.log('Print Frame Metrics:', JSON.stringify(m, null, 2));

    // Now open the exact generated print HTML in the main page at 9.5in x 5.5in (912px x 528px @ 96dpi) with print media emulation to capture the exact print preview screenshot and PDF!
    if (htmlContent) {
      await client.send('Emulation.setDeviceMetricsOverride', {
        width: 912,
        height: 528,
        deviceScaleFactor: 2,
        mobile: false
      });
      await client.send('Emulation.setEmulatedMedia', { media: 'print' });

      await client.send('Runtime.evaluate', {
        expression: `
          document.open();
          document.write(${JSON.stringify(htmlContent)});
          document.close();
        `
      });
      await sleep(1000);

      const printCheck = await client.send('Runtime.evaluate', {
        expression: `
          (() => {
            const sheet = document.getElementById('waybillSheet');
            const meta = document.querySelector('.meta');
            const table = document.querySelector('.items');
            const addrEl = [...document.querySelectorAll('.meta-group strong')].find(el => el.textContent.includes('Summarecon') || el.textContent.includes('Mall'));
            const sigLines = [...document.querySelectorAll('.signature .line')];
            const sr = sheet.getBoundingClientRect();
            const mr = meta.getBoundingClientRect();
            const tr = table.getBoundingClientRect();
            const ar = addrEl?.getBoundingClientRect();
            const lr = sigLines[0]?.getBoundingClientRect();
            return {
              viewport: { w: window.innerWidth, h: window.innerHeight },
              sheetBox: { left: Math.round(sr.left), right: Math.round(sr.right), top: Math.round(sr.top), bottom: Math.round(sr.bottom), width: Math.round(sr.width), height: Math.round(sr.height) },
              metaRightMinusTableRight: Math.round((mr.right - tr.right) * 100) / 100,
              addrRightMinusTableRight: ar ? Math.round((ar.right - tr.right) * 100) / 100 : null,
              addrOverflowPx: addrEl ? (addrEl.scrollWidth - addrEl.clientWidth) : 0,
              sigLineBottomPx: lr ? Math.round(lr.bottom) : null,
              maxPageHeightPx: Math.round(5.5 * 96),
              fitsVertically: lr ? (lr.bottom <= 5.5 * 96 - 10) : false,
              fitsHorizontally: mr.right <= window.innerWidth - 20 && tr.right <= window.innerWidth - 20
            };
          })()
        `,
        returnByValue: true
      });
      console.log('Emulated Print Page Verification:', JSON.stringify(printCheck.result?.value, null, 2));

      // Capture high-DPI screenshot of exact 9.5x5.5in sheet
      const shot = await client.send('Page.captureScreenshot', { format: 'png' });
      const shotPath = path.join(artifactDir, 'live-cf-sj-20261123-001-verified.png');
      fs.writeFileSync(shotPath, Buffer.from(shot.data, 'base64'));
      console.log('Saved exact Continuous Form print sheet screenshot:', shotPath);

      // Also generate real PDF via Page.printToPDF to verify exact 1-page count
      const pdf = await client.send('Page.printToPDF', {
        printBackground: true,
        preferCSSPageSize: true
      });
      const pdfBuf = Buffer.from(pdf.data, 'base64');
      const pdfStr = pdfBuf.toString('latin1');
      const pageMatches = pdfStr.match(/\/Type\s*\/Page\b/g) || [];
      console.log('Generated PDF byte size:', pdfBuf.length, 'PDF Page Count:', pageMatches.length);
    }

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
