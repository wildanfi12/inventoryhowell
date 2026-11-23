'use strict';
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const appPath = path.join(root, 'app.js');
let code = fs.readFileSync(appPath, 'utf8');

// 1. Replace dynamic tiers in printWaybill
const oldTiers = `    const itemCount=(dispatch?.items||[]).length;
    const isCompact=itemCount>=9&&itemCount<=12,isDense=itemCount>=13&&itemCount<=17,isUltraDense=itemCount>=18&&itemCount<=23,isExtreme=itemCount>=24;
    const dynFont=isExtreme?'6.0pt':isUltraDense?'7.0pt':isDense?'7.8pt':isCompact?'8.5pt':'9.2pt';
    const dynBrandTitle=isExtreme?'8pt':isUltraDense?'8.5pt':isDense?'9.2pt':isCompact?'9.8pt':'10.5pt';
    const dynDocTitle=isExtreme?'8.5pt':isUltraDense?'9pt':isDense?'9.5pt':isCompact?'10.2pt':'11pt';
    const dynLineH=isExtreme?'0.98':isUltraDense?'1.02':isDense?'1.05':isCompact?'1.1':'1.15';
    const dynCellPad=isExtreme?'0.08mm 0.5mm':isUltraDense?'0.16mm 0.8mm':isDense?'0.28mm 1mm':isCompact?'0.5mm 1.2mm':'0.8mm 1.5mm';
    const dynSigSpace=isExtreme?'3.5mm':isUltraDense?'5mm':isDense?'8mm':isCompact?'12mm':'18mm';
    const dynMetaGap=isExtreme?'0.05mm 1mm':isUltraDense?'0.1mm 1.5mm':isDense?'0.2mm 1.5mm':isCompact?'0.4mm 2mm':'0.5mm 2.5mm';
    const dynRemarksPad=isExtreme?'0.1mm 0.8mm':isUltraDense?'0.15mm 1mm':isDense?'0.25mm 1.2mm':isCompact?'0.4mm 1.5mm':'0.6mm 2mm';`;

const newTiers = `    const itemCount=(dispatch?.items||[]).length;
    const isMedium=itemCount>=6&&itemCount<=8,isCompact=itemCount>=9&&itemCount<=12,isDense=itemCount>=13&&itemCount<=17,isUltraDense=itemCount>=18&&itemCount<=23,isExtreme=itemCount>=24;
    const dynFont=isExtreme?'6.0pt':isUltraDense?'6.8pt':isDense?'7.5pt':isCompact?'8.2pt':isMedium?'8.8pt':'9.0pt';
    const dynBrandTitle=isExtreme?'7.8pt':isUltraDense?'8.2pt':isDense?'8.8pt':isCompact?'9.5pt':isMedium?'10.0pt':'10.2pt';
    const dynDocTitle=isExtreme?'8.2pt':isUltraDense?'8.8pt':isDense?'9.2pt':isCompact?'10.0pt':isMedium?'10.5pt':'10.8pt';
    const dynLineH=isExtreme?'0.98':isUltraDense?'1.02':isDense?'1.05':isCompact?'1.1':isMedium?'1.14':'1.15';
    const dynCellPad=isExtreme?'0.08mm 0.5mm':isUltraDense?'0.15mm 0.8mm':isDense?'0.25mm 1mm':isCompact?'0.42mm 1.2mm':isMedium?'0.55mm 1.4mm':'0.75mm 1.5mm';
    const dynSigSpace=isExtreme?'3.5mm':isUltraDense?'4.5mm':isDense?'6.5mm':isCompact?'8.5mm':isMedium?'11mm':'13.5mm';
    const dynMetaGap=isExtreme?'0.05mm 1mm':isUltraDense?'0.1mm 1.2mm':isDense?'0.18mm 1.5mm':isCompact?'0.28mm 1.8mm':isMedium?'0.35mm 2mm':'0.4mm 2mm';
    const dynRemarksPad=isExtreme?'0.1mm 0.8mm':isUltraDense?'0.15mm 1mm':isDense?'0.25mm 1.2mm':isCompact?'0.35mm 1.4mm':isMedium?'0.45mm 1.6mm':'0.5mm 1.8mm';`;

if (!code.replace(/\r\n/g, '\n').includes(oldTiers.replace(/\r\n/g, '\n'))) {
  console.error('Could not find oldTiers in app.js');
  process.exit(1);
}

code = code.replace(/\r\n/g, '\n');
code = code.replace(oldTiers.replace(/\r\n/g, '\n'), newTiers.replace(/\r\n/g, '\n'));

// 2. Replace Continuous Form CSS block
const cfStartMarker = `: \`@page{size:9.5in 5.5in;margin:2.5mm 0 2.5mm 0}@media print,screen{`;
const cfEndMarker = `    const rows=dispatch.items.map((item,index)=>{`;

const cfStartIdx = code.indexOf(cfStartMarker);
const cfEndIdx = code.indexOf(cfEndMarker, cfStartIdx);

if (cfStartIdx === -1 || cfEndIdx === -1) {
  console.error('Could not locate Continuous Form CSS block:', { cfStartIdx, cfEndIdx });
  process.exit(1);
}

const newCfCss = `: \`@page{size:9.5in 5.5in;margin:3mm 12mm 3mm 12mm}@media print,screen{
           *,*::before,*::after,html,body{box-sizing:border-box!important;font-family:Arial,"Helvetica Neue",Helvetica,sans-serif!important;font-size:\${dynFont}!important;font-weight:700!important;color:#000!important;line-height:\${dynLineH}!important}
           html,body{width:206mm!important;max-width:100%!important;margin:0 auto!important;padding:0!important;background:#fff!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}
           #waybillSheet{width:100%!important;max-width:100%!important;max-height:none!important;overflow:visible!important;margin:0 auto!important;padding:0 0.5mm 1mm 0.5mm!important;box-sizing:border-box!important}
           .watermark{display:none!important}
           .brand{display:flex!important;justify-content:space-between!important;align-items:flex-start!important;padding-bottom:0.5mm!important;border-bottom:1.5px solid #000!important;gap:4mm!important;width:100%!important;box-sizing:border-box!important}
           .brand-copy{flex:1 1 auto;min-width:0}
           .brand-copy strong{display:block!important;font-size:\${dynBrandTitle}!important;font-weight:700!important;line-height:1.15!important}
           .brand-copy span{display:block!important;font-size:\${dynFont}!important;font-weight:700!important;line-height:1.15!important}
           .brand-copy small{display:block!important;font-size:\${dynFont}!important;font-weight:700!important;line-height:1.15!important}
           .doc-number{text-align:right!important;min-width:55mm!important;max-width:75mm!important;flex-shrink:0!important;white-space:nowrap!important}
           .doc-number small{display:block!important;font-size:\${dynFont}!important;font-weight:700!important;line-height:1.15!important}
           .doc-number strong{display:block!important;font-size:\${dynFont}!important;font-weight:700!important;line-height:1.15!important;margin:0.3mm 0!important}
           .document-title{margin:0.5mm 0!important;padding:0.3mm 0!important;border-bottom:1.5px solid #000!important;text-align:center!important;width:100%!important;box-sizing:border-box!important}
           .document-title h1{margin:0!important;font-size:\${dynDocTitle}!important;font-weight:700!important;letter-spacing:0.04em!important;line-height:1.15!important}
           .document-title p{margin:0.2mm 0 0!important;font-size:\${dynFont}!important;font-weight:700!important;line-height:1.15!important}
           .meta{display:grid!important;grid-template-columns:minmax(0,37fr) minmax(0,63fr)!important;gap:0.5mm 4mm!important;margin-bottom:0.5mm!important;width:100%!important;box-sizing:border-box!important}
           .meta-group{display:grid!important;grid-template-columns:minmax(27mm,auto) minmax(0,1fr)!important;gap:\${dynMetaGap}!important;align-content:start!important;min-width:0!important;max-width:100%!important;box-sizing:border-box!important}
           .meta-group h2{grid-column:1/-1!important;margin:0 0 1px!important;padding-bottom:1px!important;border-bottom:1px solid #000!important;font-size:\${dynFont}!important;font-weight:700!important;line-height:1.15!important}
           .meta-group span{font-size:\${dynFont}!important;font-weight:700!important;white-space:nowrap!important;line-height:1.15!important;color:#000!important}
           .meta-group strong{font-size:\${dynFont}!important;font-weight:700!important;line-height:1.15!important;color:#000!important;min-width:0!important;max-width:100%!important;word-break:normal!important;overflow-wrap:break-word!important;word-wrap:break-word!important;white-space:normal!important}
           .table-wrap{width:100%!important;box-sizing:border-box!important}
           .items{width:100%!important;border-collapse:collapse!important;table-layout:fixed!important;margin:0.5mm 0!important;box-sizing:border-box!important}
           .items th,.items td{border:1.2px solid #000!important;padding:\${dynCellPad}!important;vertical-align:middle!important;font-size:\${dynFont}!important;font-weight:700!important;word-break:break-word!important;line-height:1.15!important}
           .items th{background:#f0f0f0!important;text-align:center!important}
           .items th:nth-child(1),.items td:nth-child(1){width:6%!important;text-align:center!important}
           .items th:nth-child(2){width:19%!important;text-align:center!important}
           .items td:nth-child(2){width:19%!important;text-align:left!important;padding-left:2mm!important}
           .items th:nth-child(3){width:49%!important;text-align:center!important}
           .items td:nth-child(3){width:49%!important;text-align:left!important;padding-left:2mm!important}
           .items th:nth-child(4),.items td:nth-child(4){width:13%!important;text-align:center!important}
           .items th:nth-child(5),.items td:nth-child(5){width:13%!important;text-align:center!important}
           .items td strong,.items td small{font-size:\${dynFont}!important;font-weight:700!important;color:#000!important}
           .remarks{width:100%!important;min-height:3.8mm!important;margin-top:0.5mm!important;margin-bottom:0.4mm!important;padding:\${dynRemarksPad}!important;border:1.2px solid #000!important;font-size:\${dynFont}!important;font-weight:700!important;line-height:1.15!important;box-sizing:border-box!important}
           .remarks strong{display:inline-block!important;margin-right:4px!important;font-size:\${dynFont}!important;font-weight:700!important}
           .acknowledgement{width:100%!important;margin:0.35mm 0 0.5mm!important;font-size:\${dynFont}!important;font-weight:700!important;line-height:1.15!important;word-break:break-word!important;box-sizing:border-box!important}
           .signatures{display:grid!important;grid-template-columns:repeat(3,1fr)!important;gap:10mm!important;width:100%!important;margin:1.2mm auto 0!important;text-align:center!important;box-sizing:border-box!important}
           .signature{display:flex!important;flex-direction:column!important;align-items:center!important}
           .signature .role{margin:0!important;font-size:\${dynFont}!important;font-weight:700!important;line-height:1.15!important}
           .signature .space{height:\${dynSigSpace}!important}
           .signature .line{border-top:1.5px solid #000!important;width:80%!important;height:0!important;margin:0 auto!important}
         }@media print{
           html,body{width:206mm!important;max-width:100%!important;margin:0 auto!important}
           body,#waybillSheet{break-inside:avoid!important;page-break-inside:avoid!important}
           .brand,.document-title,.meta,.remarks,.acknowledgement,.signatures{break-inside:avoid!important;page-break-inside:avoid!important}
           .items thead{display:table-header-group!important}
           .items tr{break-inside:avoid!important;page-break-inside:avoid!important}
         }\`;\n`;

code = code.substring(0, cfStartIdx) + newCfCss + code.substring(cfEndIdx);

// 3. Wrap body content in #waybillSheet and update auto-scale script
const oldBodyOpen = `\${paperOverrides}</style></head><body><header class="brand">`;
const newBodyOpen = `\${paperOverrides}</style></head><body><div id="waybillSheet" class="waybill-sheet"><header class="brand">`;

if (!code.includes(oldBodyOpen)) {
  console.error('Could not find oldBodyOpen in app.js');
  process.exit(1);
}
code = code.replace(oldBodyOpen, newBodyOpen);

// Remove inline white-space:nowrap!important on Kontak cabang so it never overflows grid
code = code.replace(
  '<span>Kontak cabang</span><strong style="white-space:nowrap!important">${esc(branch?.phone||\'—\')}</strong>',
  '<span>Kontak cabang</span><strong>${esc(branch?.phone||\'—\')}</strong>'
);

const oldBodyClose = `</section>\${!isA4Portrait?'<script>(function(){var maxH=133.2*96/25.4;var curH=document.body.scrollHeight;if(curH>maxH){var factor=(maxH/curH)*0.99;document.body.style.transform=\\'scale(\\'+factor+\\')\\';document.body.style.transformOrigin=\\'top center\\';}})();</script>':''}</body></html>`;
const newBodyClose = `</section></div>\${!isA4Portrait?'<script>(function(){var sheet=document.getElementById(\\'waybillSheet\\');if(!sheet)return;var maxH=131*96/25.4;var curH=sheet.scrollHeight||sheet.offsetHeight;if(curH>maxH){var factor=(maxH/curH)*0.985;sheet.style.transform=\\'scale(\\'+factor.toFixed(4)+\\')\\';sheet.style.transformOrigin=\\'top center\\';document.body.style.height=Math.ceil(curH*factor)+\\'px\\';document.body.style.overflow=\\'hidden\\';}})();</script>':''}</body></html>`;

if (!code.includes(oldBodyClose)) {
  console.error('Could not find oldBodyClose in app.js');
  process.exit(1);
}
code = code.replace(oldBodyClose, newBodyClose);

fs.writeFileSync(appPath, code, 'utf8');
console.log('Successfully updated Continuous Form CSS and #waybillSheet wrapper in app.js');

// 4. Bump cache-busting versions in index.html and warehouse/index.html
const oldVer = '20261123-stock-100-v1';
const newVer = '20261123-cf-noclip-v1';

['index.html', 'warehouse/index.html'].forEach(rel => {
  const file = path.join(root, rel);
  let html = fs.readFileSync(file, 'utf8');
  html = html.replaceAll(oldVer, newVer);
  fs.writeFileSync(file, html, 'utf8');
  console.log(`Bumped version in ${rel} to ${newVer}`);
});
