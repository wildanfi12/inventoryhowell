'use strict';
const { DatabaseSync } = require('node:sqlite');
const crypto = require('node:crypto');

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

const db = new DatabaseSync('/var/lib/howell-inventory/inventory.sqlite');
db.exec('BEGIN IMMEDIATE');

try {
  const currentRow = db.prepare('SELECT singleton, revision, payload, updated_at, updated_by FROM inventory_state WHERE singleton = 1').get();
  if (!currentRow) throw new Error('No inventory_state row found!');

  const state = JSON.parse(currentRow.payload);
  const currentRevision = Number(currentRow.revision);
  console.log('Current revision:', currentRevision);
  console.log('Products count:', state.products.length);

  const date = '2026-11-23';
  const at = new Date().toISOString();
  const nowMs = Date.now();
  const updatedBy = 'admin:Nick';

  state.countHistory = Array.isArray(state.countHistory) ? state.countHistory : [];
  state.audit = Array.isArray(state.audit) ? state.audit : [];
  const newCounts = [];

  let countUpdated = 0;
  for (const product of state.products) {
    const previous = (product.stock != null && Number.isFinite(Number(product.stock))) ? Number(product.stock) : null;
    const physical = 100;
    const delta = previous == null ? null : (physical - previous);

    product.stock = physical;
    product.stockSource = 'Bizgo';

    const countRecord = {
      level: 'Gudang pusat',
      sku: product.sku,
      previous,
      physical,
      delta,
      date,
      at,
      source: 'Bizgo',
      actor: 'Nick'
    };

    newCounts.push({
      sku: product.sku,
      physical,
      previous,
      date,
      source: 'Bizgo',
      actor: 'Nick',
      updatedAt: at
    });

    state.countHistory.unshift(countRecord);

    const rand = Math.random().toString(36).slice(2, 8);
    state.audit.unshift({
      id: 'AUD-' + nowMs + '-' + rand + '-' + product.sku,
      action: 'stock-update',
      entity: 'warehouse',
      entityId: product.sku,
      actor: 'Nick',
      at,
      details: {
        previous,
        physical,
        delta,
        source: 'Bizgo'
      }
    });
    countUpdated++;
  }

  // Prepend batch audit record
  state.audit.unshift({
    id: 'AUD-' + nowMs + '-batch-stock-100',
    action: 'stock-update',
    entity: 'warehouse',
    entityId: 'all-sku',
    actor: 'Nick',
    at,
    details: {
      previous: 'mixed',
      physical: 100,
      delta: 'updated to 100',
      source: 'Bizgo',
      count: state.products.length
    }
  });

  state.counts = newCounts;
  state.demo = false;

  if (!validState(state)) {
    throw new Error('Modified state failed validState validation!');
  }

  const nextRevision = currentRevision + 1;
  const payload = JSON.stringify(state);
  const digest = crypto.createHash('sha256').update(payload).digest('hex');

  const upsertQuery = 'INSERT INTO inventory_state(singleton, revision, payload, updated_at, updated_by) ' +
    'VALUES(1, ?, ?, ?, ?) ON CONFLICT(singleton) DO UPDATE SET ' +
    'revision=excluded.revision, payload=excluded.payload, updated_at=excluded.updated_at, updated_by=excluded.updated_by';

  db.prepare(upsertQuery).run(nextRevision, payload, at, updatedBy);

  db.prepare('INSERT INTO inventory_state_audit(revision, changed_at, changed_by, payload_sha256) VALUES(?, ?, ?, ?)')
    .run(nextRevision, at, updatedBy, digest);

  db.exec('COMMIT');
  console.log('SUCCESS: Updated ' + countUpdated + ' products to stock 100, revision: ' + nextRevision);
} catch (err) {
  try { db.exec('ROLLBACK'); } catch (_) {}
  console.error('FAILED:', err);
  process.exit(1);
}
