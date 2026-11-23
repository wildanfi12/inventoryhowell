'use strict';
const https = require('https');

https.get('https://inventory.howellcable.site/api/state', (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    try {
      const json = JSON.parse(data);
      console.log('HTTP Status:', res.statusCode);
      console.log('Revision:', json.revision);
      console.log('UpdatedAt:', json.updatedAt);
      const products = json.state?.products || [];
      console.log('Total products:', products.length);
      const stock100 = products.filter(p => p.stock === 100);
      console.log('Products with stock 100:', stock100.length);
      const bizgo = products.filter(p => p.stockSource === 'Bizgo');
      console.log('Products with Bizgo source:', bizgo.length);
      console.log('Counts count:', json.state?.counts?.length);
      console.log('Sample count[0]:', json.state?.counts?.[0]);
      console.log('Sample count[1]:', json.state?.counts?.[1]);
      console.log('Sample audit[0]:', json.state?.audit?.[0]);
    } catch (err) {
      console.error('Parse error:', err, data.slice(0, 300));
    }
  });
}).on('error', (err) => {
  console.error('HTTPS error:', err);
});
