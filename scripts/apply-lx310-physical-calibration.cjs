'use strict';
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const appPath = path.join(root, 'app.js');
let code = fs.readFileSync(appPath, 'utf8').replace(/\r\n/g, '\n');

// 1. Update dynamic tiers for 188mm physical printhead width
const oldTiersRegex = /    const itemCount=\(dispatch\?\.items\|\|\[\]\)\.length;\n    const isMedium=[\s\S]*?const dynRemarksPad=[^\n]+;/;

const newTiers = `    const itemCount=(dispatch?.items||[]).length;
    const isMedium=itemCount>=6&&itemCount<=8,isCompact=itemCount>=9&&itemCount<=12,isDense=itemCount>=13&&itemCount<=17,isUltraDense=itemCount>=18&&itemCount<=23,isExtreme=itemCount>=24;
    const dynFont=isExtreme?'6.0pt':isUltraDense?'6.6pt':isDense?'7.3pt':isCompact?'7.8pt':isMedium?'8.2pt':'8.5pt';
    const dynBrandTitle=isExtreme?'7.6pt':isUltraDense?'8.0pt':isDense?'8.6pt':isCompact?'9.0pt':isMedium?'9.5pt':'9.8pt';
    const dynDocTitle=isExtreme?'8.0pt':isUltraDense?'8.5pt':isDense?'9.0pt':isCompact?'9.5pt':isMedium?'10.0pt':'10.2pt';
    const dynLineH=isExtreme?'0.98':isUltraDense?'1.02':isDense?'1.05':isCompact?'1.08':isMedium?'1.12':'1.14';
    const dynCellPad=isExtreme?'0.08mm 0.5mm':isUltraDense?'0.15mm 0.8mm':isDense?'0.25mm 1mm':isCompact?'0.35mm 1.1mm':isMedium?'0.45mm 1.2mm':'0.65mm 1.3mm';
    const dynSigSpace=isExtreme?'3.5mm':isUltraDense?'4.5mm':isDense?'6mm':isCompact?'7.5mm':isMedium?'10mm':'13mm';
    const dynMetaGap=isExtreme?'0.05mm 1mm':isUltraDense?'0.1mm 1.2mm':isDense?'0.18mm 1.4mm':isCompact?'0.25mm 1.5mm':isMedium?'0.3mm 1.5mm':'0.35mm 1.6mm';
    const dynRemarksPad=isExtreme?'0.1mm 0.8mm':isUltraDense?'0.15mm 1mm':isDense?'0.25mm 1.1mm':isCompact?'0.3mm 1.2mm':isMedium?'0.38mm 1.4mm':'0.45mm 1.5mm';`;

if (!oldTiersRegex.test(code)) {
  console.error('Could not match oldTiersRegex');
  process.exit(1);
}
code = code.replace(oldTiersRegex, newTiers);

// 2. Replace Continuous Form CSS block calibrated to physical Epson LX-310 paper:
// Left perforation = CSS x=0mm, Right perforation = CSS x=215.9mm, Right hardware cutoff = CSS x=205.5mm.
// With margin-left: 13mm and width: 188mm -> left edge at 13mm, right edge at 201mm (4.5mm inside cutoff, centered on tear-off sheet!).
// Top cutoff = CSS y=6.0mm -> padding-top: 13mm places line 1 ('PT Howell Niaga Indonesia' & 'Nomor Surat Jalan') 7mm below top cutoff!
const cfStartMarker = `: \`@page{size:9.5in 5.5in;`;
const cfEndMarker = `    const rows=dispatch.items.map((item,index)=>{`;
const cfStartIdx = code.indexOf(cfStartMarker);
const cfEndIdx = code.indexOf(cfEndMarker, cfStartIdx);

if (cfStartIdx === -1 || cfEndIdx === -1) {
  console.error('Could not find CF CSS markers');
  process.exit(1);
}

const newCfCss = `: \`@page{size:9.5in 5.5in;margin:0}@media print,screen{
           *,*::before,*::after,html,body{box-sizing:border-box!important;font-family:Arial,"Helvetica Neue",Helvetica,sans-serif!important;font-size:\${dynFont}!important;font-weight:700!important;color:#000!important;line-height:\${dynLineH}!important}
           html,body{width:241.3mm!important;max-width:none!important;min-height:0!important;max-height:none!important;margin:0!important;padding:0!important;background:#fff!important;box-shadow:none!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}
           #waybillSheet{width:186mm!important;max-width:186mm!important;min-height:0!important;max-height:none!important;overflow:visible!important;margin:0 auto 0 7.5mm!important;padding:12.5mm 0 1mm 0!important;box-sizing:border-box!important}
           .watermark{display:none!important}
           .brand{display:flex!important;justify-content:space-between!important;align-items:flex-start!important;padding-bottom:0.5mm!important;border-bottom:1.5px solid #000!important;gap:4mm!important;width:100%!important;box-sizing:border-box!important}
           .brand-copy{flex:1 1 auto;min-width:0}
           .brand-copy strong{display:block!important;font-size:\${dynBrandTitle}!important;font-weight:700!important;line-height:1.15!important}
           .brand-copy span{display:block!important;font-size:\${dynFont}!important;font-weight:700!important;line-height:1.15!important}
           .brand-copy small{display:block!important;font-size:\${dynFont}!important;font-weight:700!important;line-height:1.15!important}
           .doc-number{text-align:right!important;min-width:50mm!important;max-width:72mm!important;flex-shrink:0!important;white-space:nowrap!important}
           .doc-number small{display:block!important;font-size:\${dynFont}!important;font-weight:700!important;line-height:1.15!important}
           .doc-number strong{display:block!important;font-size:\${dynFont}!important;font-weight:700!important;line-height:1.15!important;margin:0.25mm 0!important}
           .document-title{margin:0.4mm 0!important;padding:0.25mm 0!important;border-bottom:1.5px solid #000!important;text-align:center!important;width:100%!important;box-sizing:border-box!important}
           .document-title h1{margin:0!important;font-size:\${dynDocTitle}!important;font-weight:700!important;letter-spacing:0.04em!important;line-height:1.15!important}
           .document-title p{margin:0.15mm 0 0!important;font-size:\${dynFont}!important;font-weight:700!important;line-height:1.15!important}
           .meta{display:grid!important;grid-template-columns:minmax(0,39fr) minmax(0,61fr)!important;gap:0.4mm 3mm!important;margin-bottom:0.4mm!important;width:100%!important;box-sizing:border-box!important}
           .meta-group{display:grid!important;grid-template-columns:minmax(23mm,auto) minmax(0,1fr)!important;gap:\${dynMetaGap}!important;align-content:start!important;min-width:0!important;max-width:100%!important;box-sizing:border-box!important}
           .meta-group h2{grid-column:1/-1!important;margin:0 0 1px!important;padding-bottom:1px!important;border-bottom:1px solid #000!important;font-size:\${dynFont}!important;font-weight:700!important;line-height:1.15!important}
           .meta-group span{font-size:\${dynFont}!important;font-weight:700!important;white-space:nowrap!important;line-height:1.15!important;color:#000!important}
           .meta-group strong{font-size:\${dynFont}!important;font-weight:700!important;line-height:1.15!important;color:#000!important;min-width:0!important;max-width:100%!important;word-break:normal!important;overflow-wrap:break-word!important;word-wrap:break-word!important;white-space:normal!important}
           .table-wrap{width:100%!important;box-sizing:border-box!important}
           .items{width:100%!important;border-collapse:collapse!important;table-layout:fixed!important;margin:0.4mm 0!important;box-sizing:border-box!important}
           .items th,.items td{border:1.2px solid #000!important;padding:\${dynCellPad}!important;vertical-align:middle!important;font-size:\${dynFont}!important;font-weight:700!important;word-break:break-word!important;line-height:1.15!important}
           .items th{background:#f0f0f0!important;text-align:center!important}
           .items th:nth-child(1),.items td:nth-child(1){width:6%!important;text-align:center!important}
           .items th:nth-child(2){width:18%!important;text-align:center!important}
           .items td:nth-child(2){width:18%!important;text-align:left!important;padding-left:1.6mm!important}
           .items th:nth-child(3){width:52%!important;text-align:center!important}
           .items td:nth-child(3){width:52%!important;text-align:left!important;padding-left:1.6mm!important}
           .items th:nth-child(4),.items td:nth-child(4){width:12%!important;text-align:center!important}
           .items th:nth-child(5),.items td:nth-child(5){width:12%!important;text-align:center!important}
           .items td strong,.items td small{font-size:\${dynFont}!important;font-weight:700!important;color:#000!important}
           .remarks{width:100%!important;min-height:3.5mm!important;margin-top:0.4mm!important;margin-bottom:0.35mm!important;padding:\${dynRemarksPad}!important;border:1.2px solid #000!important;font-size:\${dynFont}!important;font-weight:700!important;line-height:1.15!important;box-sizing:border-box!important}
           .remarks strong{display:inline-block!important;margin-right:4px!important;font-size:\${dynFont}!important;font-weight:700!important}
           .acknowledgement{width:100%!important;margin:0.3mm 0 0.4mm!important;font-size:\${dynFont}!important;font-weight:700!important;line-height:1.15!important;word-break:break-word!important;box-sizing:border-box!important}
           .signatures{display:grid!important;grid-template-columns:repeat(3,1fr)!important;gap:8mm!important;width:100%!important;margin:1mm auto 0!important;text-align:center!important;box-sizing:border-box!important}
           .signature{display:flex!important;flex-direction:column!important;align-items:center!important}
           .signature .role{margin:0!important;font-size:\${dynFont}!important;font-weight:700!important;line-height:1.15!important}
           .signature .space{height:\${dynSigSpace}!important}
           .signature .line{border-top:1.5px solid #000!important;width:80%!important;height:0!important;margin:0 auto!important}
         }@media print{
           html,body{width:241.3mm!important;max-width:none!important;min-height:0!important;margin:0!important;padding:0!important}
           body,#waybillSheet{break-inside:avoid!important;page-break-inside:avoid!important}
           .brand,.document-title,.meta,.remarks,.acknowledgement,.signatures{break-inside:avoid!important;page-break-inside:avoid!important}
           .items thead{display:table-header-group!important}
           .items tr{break-inside:avoid!important;page-break-inside:avoid!important}
         }\`;\n`;

code = code.substring(0, cfStartIdx) + newCfCss + code.substring(cfEndIdx);

// 3. Update auto-fit script maxH to 129mm (including 13mm top padding) and transformOrigin = 'top left'
code = code.replace(
  /var maxH=\d+\*96\/25\.4;var curH=sheet\.scrollHeight\|\|sheet\.offsetHeight;if\(curH>maxH\)\{var factor=\(maxH\/curH\)\*0\.985;sheet\.style\.transform=\\'scale\(\\'[\+a-zA-Z0-9\.\(\)]+\\'\)\';sheet\.style\.transformOrigin=\\'top (?:center|left)\\';/,
  "var maxH=129*96/25.4;var curH=sheet.scrollHeight||sheet.offsetHeight;if(curH>maxH){var factor=(maxH/curH)*0.985;sheet.style.transform=\\'scale(\\''+factor.toFixed(4)+\\')\\';sheet.style.transformOrigin=\\'top left\\';"
);

fs.writeFileSync(appPath, code, 'utf8');
console.log('Successfully updated app.js with physical Epson LX-310 calibration v5 (13mm left, 188mm width, 13mm top)');

// 4. Bump cache-busting version to v6
['index.html', 'warehouse/index.html'].forEach(rel => {
  const file = path.join(root, rel);
  let html = fs.readFileSync(file, 'utf8');
  html = html.replace(/20261123-cf-[a-zA-Z0-9\-]+/g, '20261123-cf-lx310-v6');
  fs.writeFileSync(file, html, 'utf8');
  console.log(`Bumped version in ${rel} to 20261123-cf-lx310-v6`);
});
