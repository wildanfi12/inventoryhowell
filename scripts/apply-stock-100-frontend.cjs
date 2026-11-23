'use strict';
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');

// 1. Update app.js
let appJs = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

appJs = appJs.replace(
  "updateSyncStatus('Menyimpan saldo awal…','Menulis stok 50 unit per SKU, sumber Bizgo, ke database bersama.');",
  "updateSyncStatus('Menyimpan saldo awal…','Menulis stok 100 unit per SKU, sumber Bizgo, ke database bersama.');"
);
appJs = appJs.replace(
  "updateSyncStatus(`Stok awal tersimpan · ${syncTime}`,`Semua ${data.products.length} SKU disimpan 50 unit dari Bizgo pada database bersama (Revisi ${serverRevision}).`);",
  "updateSyncStatus(`Stok awal tersimpan · ${syncTime}`,`Semua ${data.products.length} SKU disimpan 100 unit dari Bizgo pada database bersama (Revisi ${serverRevision}).`);"
);
appJs = appJs.replace(
  "toast(`Saldo awal tersimpan: ${data.products.length} SKU × 50 unit · Bizgo · Nick.`);",
  "toast(`Saldo awal tersimpan: ${data.products.length} SKU × 100 unit · Bizgo · Nick.`);"
);
appJs = appJs.replace(
  "stockInitialized?`Semua ${data.products.length} SKU disimpan 50 unit dari Bizgo pada database bersama (Revisi ${serverRevision}).`",
  "stockInitialized?`Semua ${data.products.length} SKU disimpan 100 unit dari Bizgo pada database bersama (Revisi ${serverRevision}).`"
);

appJs = appJs.replace(
  "product.stock=50;product.stockSource='Bizgo';const count={level:'Gudang pusat',sku:product.sku,physical:50,previous:null,delta:null,date,at,source:'Bizgo',actor:'Nick'};",
  "product.stock=100;product.stockSource='Bizgo';const count={level:'Gudang pusat',sku:product.sku,physical:100,previous:null,delta:null,date,at,source:'Bizgo',actor:'Nick'};"
);
appJs = appJs.replace(
  "recordAudit('stock-opening-import','warehouse','all-sku',{quantity:50,source:'Bizgo',count:data.products.length},'Nick');",
  "recordAudit('stock-opening-import','warehouse','all-sku',{quantity:100,source:'Bizgo',count:data.products.length},'Nick');"
);

fs.writeFileSync(path.join(root, 'app.js'), appJs, 'utf8');
console.log('Updated app.js with stock 100 successfully.');

// 2. Bump versions in index.html and warehouse/index.html
const oldVer = '20261121-modal-fix-v5';
const newVer = '20261123-stock-100-v1';

['index.html', 'warehouse/index.html'].forEach(rel => {
  const file = path.join(root, rel);
  let content = fs.readFileSync(file, 'utf8');
  content = content.replaceAll(oldVer, newVer);
  fs.writeFileSync(file, content, 'utf8');
  console.log(`Bumped version in ${rel} to ${newVer}`);
});
