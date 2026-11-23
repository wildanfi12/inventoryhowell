'use strict';
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const appPath = path.join(root, 'app.js');
let code = fs.readFileSync(appPath, 'utf8').replace(/\r\n/g, '\n');

// 1. Update dynamic tiers so 6-8 items naturally fit within ~110mm (safe inside Epson LX-310 Default Margins)
const oldTiers = `    const itemCount=(dispatch?.items||[]).length;
    const isMedium=itemCount>=6&&itemCount<=8,isCompact=itemCount>=9&&itemCount<=12,isDense=itemCount>=13&&itemCount<=17,isUltraDense=itemCount>=18&&itemCount<=23,isExtreme=itemCount>=24;
    const dynFont=isExtreme?'6.0pt':isUltraDense?'6.8pt':isDense?'7.5pt':isCompact?'8.2pt':isMedium?'8.8pt':'9.0pt';
    const dynBrandTitle=isExtreme?'7.8pt':isUltraDense?'8.2pt':isDense?'8.8pt':isCompact?'9.5pt':isMedium?'10.0pt':'10.2pt';
    const dynDocTitle=isExtreme?'8.2pt':isUltraDense?'8.8pt':isDense?'9.2pt':isCompact?'10.0pt':isMedium?'10.5pt':'10.8pt';
    const dynLineH=isExtreme?'0.98':isUltraDense?'1.02':isDense?'1.05':isCompact?'1.1':isMedium?'1.14':'1.15';
    const dynCellPad=isExtreme?'0.08mm 0.5mm':isUltraDense?'0.15mm 0.8mm':isDense?'0.25mm 1mm':isCompact?'0.42mm 1.2mm':isMedium?'0.55mm 1.4mm':'0.75mm 1.5mm';
    const dynSigSpace=isExtreme?'3.5mm':isUltraDense?'4.5mm':isDense?'6.5mm':isCompact?'8.5mm':isMedium?'11mm':'13.5mm';
    const dynMetaGap=isExtreme?'0.05mm 1mm':isUltraDense?'0.1mm 1.2mm':isDense?'0.18mm 1.5mm':isCompact?'0.28mm 1.8mm':isMedium?'0.35mm 2mm':'0.4mm 2mm';
    const dynRemarksPad=isExtreme?'0.1mm 0.8mm':isUltraDense?'0.15mm 1mm':isDense?'0.25mm 1.2mm':isCompact?'0.35mm 1.4mm':isMedium?'0.45mm 1.6mm':'0.5mm 1.8mm';`;

const newTiers = `    const itemCount=(dispatch?.items||[]).length;
    const isMedium=itemCount>=6&&itemCount<=8,isCompact=itemCount>=9&&itemCount<=12,isDense=itemCount>=13&&itemCount<=17,isUltraDense=itemCount>=18&&itemCount<=23,isExtreme=itemCount>=24;
    const dynFont=isExtreme?'6.0pt':isUltraDense?'6.8pt':isDense?'7.5pt':isCompact?'8.0pt':isMedium?'8.5pt':'8.8pt';
    const dynBrandTitle=isExtreme?'7.8pt':isUltraDense?'8.2pt':isDense?'8.8pt':isCompact?'9.2pt':isMedium?'9.8pt':'10.0pt';
    const dynDocTitle=isExtreme?'8.2pt':isUltraDense?'8.8pt':isDense?'9.2pt':isCompact?'9.8pt':isMedium?'10.2pt':'10.5pt';
    const dynLineH=isExtreme?'0.98':isUltraDense?'1.02':isDense?'1.05':isCompact?'1.08':isMedium?'1.12':'1.14';
    const dynCellPad=isExtreme?'0.08mm 0.5mm':isUltraDense?'0.15mm 0.8mm':isDense?'0.25mm 1mm':isCompact?'0.35mm 1.2mm':isMedium?'0.45mm 1.3mm':'0.65mm 1.4mm';
    const dynSigSpace=isExtreme?'3.5mm':isUltraDense?'4.5mm':isDense?'6mm':isCompact?'7.5mm':isMedium?'9.5mm':'12mm';
    const dynMetaGap=isExtreme?'0.05mm 1mm':isUltraDense?'0.1mm 1.2mm':isDense?'0.18mm 1.5mm':isCompact?'0.25mm 1.6mm':isMedium?'0.3mm 1.8mm':'0.35mm 2mm';
    const dynRemarksPad=isExtreme?'0.1mm 0.8mm':isUltraDense?'0.15mm 1mm':isDense?'0.25mm 1.2mm':isCompact?'0.3mm 1.3mm':isMedium?'0.4mm 1.5mm':'0.45mm 1.6mm';`;

if (code.includes(oldTiers)) {
  code = code.replace(oldTiers, newTiers);
} else if (!code.includes(newTiers)) {
  console.error('Could not find oldTiers or newTiers');
  process.exit(1);
}

// 2. Update Continuous Form CSS block for Epson LX-310 ESC/P 9.5x5.5in (8.0in / 203.2mm max printhead width, Default Margins)
const cfStartMarker = `: \`@page{size:9.5in 5.5in;`;
const cfEndMarker = `    const rows=dispatch.items.map((item,index)=>{`;
const cfStartIdx = code.indexOf(cfStartMarker);
const cfEndIdx = code.indexOf(cfEndMarker, cfStartIdx);

if (cfStartIdx === -1 || cfEndIdx === -1) {
  console.error('Could not find CF CSS markers');
  process.exit(1);
}

const newCfCss = `: \`@page{size:9.5in 5.5in;margin:2.5mm 4mm 2.5mm 4mm}@media print,screen{
           *,*::before,*::after,html,body{box-sizing:border-box!important;font-family:Arial,"Helvetica Neue",Helvetica,sans-serif!important;font-size:\${dynFont}!important;font-weight:700!important;color:#000!important;line-height:\${dynLineH}!important}
           html,body{width:100%!important;max-width:202mm!important;min-height:0!important;max-height:none!important;margin:0 auto!important;padding:0!important;background:#fff!important;box-shadow:none!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}
           #waybillSheet{width:100%!important;max-width:100%!important;min-height:0!important;max-height:none!important;overflow:visible!important;margin:0 auto!important;padding:0 0.8mm 1mm 0.8mm!important;box-sizing:border-box!important}
           .watermark{display:none!important}
           .brand{display:flex!important;justify-content:space-between!important;align-items:flex-start!important;padding-bottom:0.5mm!important;border-bottom:1.5px solid #000!important;gap:4mm!important;width:100%!important;box-sizing:border-box!important}
           .brand-copy{flex:1 1 auto;min-width:0}
           .brand-copy strong{display:block!important;font-size:\${dynBrandTitle}!important;font-weight:700!important;line-height:1.14!important}
           .brand-copy span{display:block!important;font-size:\${dynFont}!important;font-weight:700!important;line-height:1.14!important}
           .brand-copy small{display:block!important;font-size:\${dynFont}!important;font-weight:700!important;line-height:1.14!important}
           .doc-number{text-align:right!important;min-width:52mm!important;max-width:72mm!important;flex-shrink:0!important;white-space:nowrap!important}
           .doc-number small{display:block!important;font-size:\${dynFont}!important;font-weight:700!important;line-height:1.14!important}
           .doc-number strong{display:block!important;font-size:\${dynFont}!important;font-weight:700!important;line-height:1.14!important;margin:0.25mm 0!important}
           .document-title{margin:0.4mm 0!important;padding:0.25mm 0!important;border-bottom:1.5px solid #000!important;text-align:center!important;width:100%!important;box-sizing:border-box!important}
           .document-title h1{margin:0!important;font-size:\${dynDocTitle}!important;font-weight:700!important;letter-spacing:0.04em!important;line-height:1.14!important}
           .document-title p{margin:0.15mm 0 0!important;font-size:\${dynFont}!important;font-weight:700!important;line-height:1.14!important}
           .meta{display:grid!important;grid-template-columns:minmax(0,35fr) minmax(0,65fr)!important;gap:0.4mm 3mm!important;margin-bottom:0.4mm!important;width:100%!important;box-sizing:border-box!important}
           .meta-group{display:grid!important;grid-template-columns:minmax(24.5mm,auto) minmax(0,1fr)!important;gap:\${dynMetaGap}!important;align-content:start!important;min-width:0!important;max-width:100%!important;box-sizing:border-box!important}
           .meta-group h2{grid-column:1/-1!important;margin:0 0 1px!important;padding-bottom:1px!important;border-bottom:1px solid #000!important;font-size:\${dynFont}!important;font-weight:700!important;line-height:1.14!important}
           .meta-group span{font-size:\${dynFont}!important;font-weight:700!important;white-space:nowrap!important;line-height:1.14!important;color:#000!important}
           .meta-group strong{font-size:\${dynFont}!important;font-weight:700!important;line-height:1.14!important;color:#000!important;min-width:0!important;max-width:100%!important;word-break:normal!important;overflow-wrap:break-word!important;word-wrap:break-word!important;white-space:normal!important}
           .table-wrap{width:100%!important;box-sizing:border-box!important}
           .items{width:100%!important;border-collapse:collapse!important;table-layout:fixed!important;margin:0.4mm 0!important;box-sizing:border-box!important}
           .items th,.items td{border:1.2px solid #000!important;padding:\${dynCellPad}!important;vertical-align:middle!important;font-size:\${dynFont}!important;font-weight:700!important;word-break:break-word!important;line-height:1.14!important}
           .items th{background:#f0f0f0!important;text-align:center!important}
           .items th:nth-child(1),.items td:nth-child(1){width:6%!important;text-align:center!important}
           .items th:nth-child(2){width:19%!important;text-align:center!important}
           .items td:nth-child(2){width:19%!important;text-align:left!important;padding-left:1.8mm!important}
           .items th:nth-child(3){width:49%!important;text-align:center!important}
           .items td:nth-child(3){width:49%!important;text-align:left!important;padding-left:1.8mm!important}
           .items th:nth-child(4),.items td:nth-child(4){width:13%!important;text-align:center!important}
           .items th:nth-child(5),.items td:nth-child(5){width:13%!important;text-align:center!important}
           .items td strong,.items td small{font-size:\${dynFont}!important;font-weight:700!important;color:#000!important}
           .remarks{width:100%!important;min-height:3.5mm!important;margin-top:0.4mm!important;margin-bottom:0.35mm!important;padding:\${dynRemarksPad}!important;border:1.2px solid #000!important;font-size:\${dynFont}!important;font-weight:700!important;line-height:1.14!important;box-sizing:border-box!important}
           .remarks strong{display:inline-block!important;margin-right:4px!important;font-size:\${dynFont}!important;font-weight:700!important}
           .acknowledgement{width:100%!important;margin:0.3mm 0 0.4mm!important;font-size:\${dynFont}!important;font-weight:700!important;line-height:1.14!important;word-break:break-word!important;box-sizing:border-box!important}
           .signatures{display:grid!important;grid-template-columns:repeat(3,1fr)!important;gap:8mm!important;width:100%!important;margin:1mm auto 0!important;text-align:center!important;box-sizing:border-box!important}
           .signature{display:flex!important;flex-direction:column!important;align-items:center!important}
           .signature .role{margin:0!important;font-size:\${dynFont}!important;font-weight:700!important;line-height:1.14!important}
           .signature .space{height:\${dynSigSpace}!important}
           .signature .line{border-top:1.5px solid #000!important;width:80%!important;height:0!important;margin:0 auto!important}
         }@media print{
           html,body{width:100%!important;max-width:202mm!important;min-height:0!important;margin:0 auto!important}
           body,#waybillSheet{break-inside:avoid!important;page-break-inside:avoid!important}
           .brand,.document-title,.meta,.remarks,.acknowledgement,.signatures{break-inside:avoid!important;page-break-inside:avoid!important}
           .items thead{display:table-header-group!important}
           .items tr{break-inside:avoid!important;page-break-inside:avoid!important}
         }\`;\n`;

code = code.substring(0, cfStartIdx) + newCfCss + code.substring(cfEndIdx);

// 3. Update maxH in the auto-fit script to 118mm so 2-line address 7-item waybill renders at 100% scale while fitting inside Default Margins
code = code.replace(
  /var maxH=(?:131|115)\*96\/25\.4;/,
  'var maxH=118*96/25.4;'
);

fs.writeFileSync(appPath, code, 'utf8');
console.log('Updated app.js for Epson LX-310 ESC/P 9.5x5.5in Default Margins (202mm / 35fr 65fr)');

// 4. Bump cache-busting version to v3
['index.html', 'warehouse/index.html'].forEach(rel => {
  const file = path.join(root, rel);
  let html = fs.readFileSync(file, 'utf8');
  html = html.replaceAll('20261123-cf-lx310-v2', '20261123-cf-lx310-v3');
  html = html.replaceAll('20261123-cf-noclip-v1', '20261123-cf-lx310-v3');
  fs.writeFileSync(file, html, 'utf8');
  console.log(`Bumped version in ${rel} to 20261123-cf-lx310-v3`);
});
