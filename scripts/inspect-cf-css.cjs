const fs = require('fs');
const code = fs.readFileSync('app.js', 'utf8');
const start = code.indexOf(': `@page{size:9.5in 5.5in');
const end = code.indexOf('const rows=dispatch.items.map', start);
console.log(code.substring(start, end));
