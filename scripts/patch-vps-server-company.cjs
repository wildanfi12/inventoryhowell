'use strict';
const fs = require('node:fs');
const p = '/opt/howell-inventory/server.cjs';
let c = fs.readFileSync(p, 'utf8');
if (!c.includes("'companyName'")) {
  if (!c.includes("'customerName','responsible'")) {
    throw new Error("Could not find 'customerName','responsible' in server.cjs");
  }
  c = c.replace("'customerName','responsible'", "'customerName','companyName','responsible'");
  fs.writeFileSync(p, c, 'utf8');
  console.log('Added companyName to warehouseOrderKeys in server.cjs');
} else {
  console.log('companyName already present in server.cjs');
}
