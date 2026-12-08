'use strict';
const { DatabaseSync } = require('node:sqlite');
const crypto = require('node:crypto');

const DEFAULT_COMPANY_NAME = 'PT. Jingga Unggul Lohjinawi';

function validState(state) {
  const arrays = ['products', 'stores', 'shipments', 'sales', 'invoices', 'returns', 'branchStock', 'counts', 'countHistory', 'audit'];
  if (!state || typeof state !== 'object' || Array.isArray(state)) return false;
  if (arrays.some(key => !Array.isArray(state[key]))) return false;
  if (state.products.some(x => !x || typeof x.sku !== 'string' || !x.sku.trim())) return false;
  if (state.stores.some(x => !x || typeof x.code !== 'string' || !x.code.trim())) return false;
  if (state.shipments.some(x => !x || typeof x.id !== 'string' || !Array.isArray(x.items))) return false;
  const unique = (rows, field) => new Set(rows.map(x => x[field])).size === rows.length;
  return unique(state.products, 'sku') && unique(state.stores, 'code') && unique(state.shipments, 'id');
}

const isCompanyLike = v => /^\s*(?:pt\.?|cv\.?|ud\.?|pd\.?)\s+/i.test(String(v || '').trim());

const db = new DatabaseSync('/var/lib/howell-inventory/inventory.sqlite');
db.exec('BEGIN IMMEDIATE');

try {
  const currentRow = db.prepare('SELECT singleton, revision, payload, updated_at, updated_by FROM inventory_state WHERE singleton = 1').get();
  if (!currentRow) throw new Error('No inventory_state row found!');

  const state = JSON.parse(currentRow.payload);
  const currentRevision = Number(currentRow.revision);
  const storeMap = new Map(state.stores.map(s => [s.code, s]));

  let shipmentsFixed = 0;
  let salesFixed = 0;

  for (const po of state.shipments) {
    const branch = storeMap.get(po.store);
    const prevCustomer = po.customerName;
    const prevCompany = po.companyName;

    const nextCompany = String(prevCompany || '').trim()
      || (isCompanyLike(prevCustomer) ? String(prevCustomer).trim() : DEFAULT_COMPANY_NAME);
    const nextBranch = branch?.name || (!isCompanyLike(prevCustomer) && prevCustomer ? String(prevCustomer).trim() : po.store);

    if (po.customerName !== nextBranch || po.companyName !== nextCompany) {
      po.customerName = nextBranch;
      po.companyName = nextCompany;
      shipmentsFixed++;
    }
  }

  for (const sale of state.sales) {
    const branch = storeMap.get(sale.store);
    if (branch?.name && sale.customerName !== branch.name) {
      sale.customerName = branch.name;
      salesFixed++;
    }
  }

  const at = new Date().toISOString();
  const updatedBy = 'admin:branch-company-fix';
  state.audit = Array.isArray(state.audit) ? state.audit : [];
  state.audit.unshift({
    id: 'AUD-' + Date.now() + '-branch-company-fix',
    action: 'update',
    entity: 'purchase-order',
    entityId: 'all-po',
    actor: 'HC',
    at,
    details: {
      note: 'Normalisasi Nama perusahaan (PT. Jingga Unggul Lohjinawi) & Cabang/customer sesuai master cabang',
      shipmentsFixed,
      salesFixed
    }
  });

  if (!validState(state)) {
    throw new Error('Modified state failed validState validation!');
  }

  const nextRevision = currentRevision + 1;
  const payload = JSON.stringify(state);
  const digest = crypto.createHash('sha256').update(payload).digest('hex');

  db.prepare(
    'INSERT INTO inventory_state(singleton, revision, payload, updated_at, updated_by) ' +
    'VALUES(1, ?, ?, ?, ?) ON CONFLICT(singleton) DO UPDATE SET ' +
    'revision=excluded.revision, payload=excluded.payload, updated_at=excluded.updated_at, updated_by=excluded.updated_by'
  ).run(nextRevision, payload, at, updatedBy);

  db.prepare('INSERT INTO inventory_state_audit(revision, changed_at, changed_by, payload_sha256) VALUES(?, ?, ?, ?)')
    .run(nextRevision, at, updatedBy, digest);

  db.exec('COMMIT');
  console.log(JSON.stringify({
    success: true,
    previousRevision: currentRevision,
    nextRevision,
    shipmentsFixed,
    salesFixed,
    sampleShipments: state.shipments.slice(0, 8).map(po => ({
      id: po.id,
      store: po.store,
      companyName: po.companyName,
      customerName: po.customerName
    }))
  }, null, 2));
} catch (err) {
  try { db.exec('ROLLBACK'); } catch (_) {}
  console.error('FAILED:', err);
  process.exit(1);
}
