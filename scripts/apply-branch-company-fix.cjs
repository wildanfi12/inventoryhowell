'use strict';
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const appPath = path.join(root, 'app.js');
let code = fs.readFileSync(appPath, 'utf8').replace(/\r\n/g, '\n');

function mustReplace(target, replacement, label) {
  if (!code.includes(target)) {
    console.error('FAILED TO FIND:', label);
    console.error('Target snippet:', target.slice(0, 200));
    process.exit(1);
  }
  code = code.replace(target, replacement);
  console.log('Replaced:', label);
}

// 1. Add DEFAULT_COMPANY_NAME, poBranchName, poCompanyName right after storeName
mustReplace(
  "  const storeName=id=>data.stores.find(x=>x.code===id)?.name||id;",
  "  const storeName=id=>data.stores.find(x=>x.code===id)?.name||id;\n" +
  "  const DEFAULT_COMPANY_NAME='PT. Jingga Unggul Lohjinawi';\n" +
  "  const isCompanyLikeName=v=>/^\\s*(?:pt\\.?|cv\\.?|ud\\.?|pd\\.?)\\s+/i.test(String(v||'').trim());\n" +
  "  const poBranchName=po=>{if(!po)return '—';const branch=data.stores.find(x=>x.code===po.store);if(branch?.name)return branch.name;const raw=String(po.customerName||'').trim();if(raw&&!isCompanyLikeName(raw))return raw;return po.store||'—'};\n" +
  "  const poCompanyName=po=>{const explicit=String(po?.companyName||'').trim();if(explicit)return explicit;const legacy=String(po?.customerName||'').trim();if(legacy&&isCompanyLikeName(legacy))return legacy;return DEFAULT_COMPANY_NAME};",
  'add poBranchName and poCompanyName helpers'
);

// 2. Fix recordSalesFromPo (line ~1530)
mustReplace(
  "const customerName = po.customerName || storeName(po.store) || 'PT. Jingga Unggul Lohjinawi';",
  "const customerName = poBranchName(po);",
  'recordSalesFromPo customerName'
);

// 3. Fix salesHistory (uniqueCustomers & rows)
mustReplace(
  "const uniqueCustomers=new Set(soldDispatches.map(x=>x.po.customerName||storeName(x.po.store)).filter(Boolean));",
  "const uniqueCustomers=new Set(soldDispatches.map(x=>poBranchName(x.po)).filter(Boolean));",
  'salesHistory uniqueCustomers'
);
mustReplace(
  "return '<tr><td><strong>'+esc(dispatch.number||'—')+'</strong><div class=\"panel-subtitle\">PO '+esc(po.id)+' · '+date(dispatch.date)+'</div></td><td><strong>'+esc(po.customerName||storeName(po.store))+'</strong></td><td>'+(Array.isArray(dispatch.items)?dispatch.items:[]).reduce((n,item)=>n+Number(item.qty||0),0).toLocaleString(currentLang === 'en' ? 'en-US' : (currentLang === 'zh' ? 'zh-CN' : 'id-ID'))+t('unit_suffix', ' unit')+'</td><td>'+statusPill(po.status)+'</td><td>'+actionButtons+'</td></tr>';",
  "return '<tr><td><strong>'+esc(dispatch.number||'—')+'</strong><div class=\"panel-subtitle\">PO '+esc(po.id)+' · '+date(dispatch.date)+'</div></td><td><strong>'+esc(poBranchName(po))+'</strong></td><td>'+(Array.isArray(dispatch.items)?dispatch.items:[]).reduce((n,item)=>n+Number(item.qty||0),0).toLocaleString(currentLang === 'en' ? 'en-US' : (currentLang === 'zh' ? 'zh-CN' : 'id-ID'))+t('unit_suffix', ' unit')+'</td><td>'+statusPill(po.status)+'</td><td>'+actionButtons+'</td></tr>';",
  'salesHistory row customer'
);

// 4. Fix warehouse() queueRows and dispatchedRows
mustReplace(
  "return '<tr><td><strong>'+esc(po.id)+'</strong><div class=\"panel-subtitle\">'+esc(po.pic||po.responsible||t('unrecorded', 'Belum dicatat'))+'</div></td><td><strong>'+esc(po.customerName||storeName(po.store))+'</strong><div class=\"panel-subtitle\">'+date(po.date)+'</div></td>",
  "return '<tr><td><strong>'+esc(po.id)+'</strong><div class=\"panel-subtitle\">'+esc(po.pic||po.responsible||t('unrecorded', 'Belum dicatat'))+'</div></td><td><strong>'+esc(poBranchName(po))+'</strong><div class=\"panel-subtitle\">'+date(po.date)+'</div></td>",
  'warehouse queue row customer'
);
// Second occurrence of dispatchedRows in warehouse() (identical template to salesHistory row)
mustReplace(
  "return '<tr><td><strong>'+esc(dispatch.number||'—')+'</strong><div class=\"panel-subtitle\">PO '+esc(po.id)+' · '+date(dispatch.date)+'</div></td><td><strong>'+esc(po.customerName||storeName(po.store))+'</strong></td><td>'+(Array.isArray(dispatch.items)?dispatch.items:[]).reduce((n,item)=>n+Number(item.qty||0),0).toLocaleString(currentLang === 'en' ? 'en-US' : (currentLang === 'zh' ? 'zh-CN' : 'id-ID'))+t('unit_suffix', ' unit')+'</td><td>'+statusPill(po.status)+'</td><td>'+actionButtons+'</td></tr>';",
  "return '<tr><td><strong>'+esc(dispatch.number||'—')+'</strong><div class=\"panel-subtitle\">PO '+esc(po.id)+' · '+date(dispatch.date)+'</div></td><td><strong>'+esc(poBranchName(po))+'</strong></td><td>'+(Array.isArray(dispatch.items)?dispatch.items:[]).reduce((n,item)=>n+Number(item.qty||0),0).toLocaleString(currentLang === 'en' ? 'en-US' : (currentLang === 'zh' ? 'zh-CN' : 'id-ID'))+t('unit_suffix', ' unit')+'</td><td>'+statusPill(po.status)+'</td><td>'+actionButtons+'</td></tr>';",
  'warehouse dispatched row customer'
);

// 5. Fix openPurchaseOrderEditor: save companyName separately and always keep customerName = store.name
mustReplace(
  "const row={...(existing||{}),id,date:values.poDate,eta:values.poDate,store:store.code,customerName:String(values.poCustomerName||'').trim()||store.name,shipTo:values.poAddress.trim(),responsible:values.poResponsible.trim(),items,status:readyForDispatch?'Disetujui':'Draft',recipient:'',grn:'',stockDispatched:false,dispatches:existing?.dispatches||[],createdAt:existing?.createdAt||new Date().toISOString()};",
  "const row={...(existing||{}),id,date:values.poDate,eta:values.poDate,store:store.code,customerName:store.name,companyName:String(values.poCompanyName||values.poCustomerName||'').trim()||DEFAULT_COMPANY_NAME,shipTo:values.poAddress.trim(),responsible:values.poResponsible.trim(),items,status:readyForDispatch?'Disetujui':'Draft',recipient:'',grn:'',stockDispatched:false,dispatches:existing?.dispatches||[],createdAt:existing?.createdAt||new Date().toISOString()};",
  'openPurchaseOrderEditor row construction'
);
mustReplace(
  "<label>Cabang retail / customer<select name=\"poStore\" id=\"poStore\" required>${branchOptions}</select></label><label>Nama perusahaan<input name=\"poCustomerName\" id=\"poCustomerName\" value=\"${esc(existing?.customerName||data.stores.find(x=>x.code===(existing?.store||storesList[0]?.code))?.name||'')}\" required></label>",
  "<label>Cabang / customer<select name=\"poStore\" id=\"poStore\" required>${branchOptions}</select></label><label>Nama perusahaan<input name=\"poCompanyName\" id=\"poCompanyName\" value=\"${esc(existing?poCompanyName(existing):DEFAULT_COMPANY_NAME)}\" required></label>",
  'openPurchaseOrderEditor form inputs'
);
mustReplace(
  "const syncBranch=(forceAddress=false)=>{const branch=data.stores.find(x=>x.code===$('#poStore').value);if(forceAddress||!$('#poCustomerName').value)$('#poCustomerName').value=branch?.name||'';if(forceAddress||!existing||!$('#poAddress').value)$('#poAddress').value=branch?.address||'';refresh()};",
  "const syncBranch=(forceAddress=false)=>{const branch=data.stores.find(x=>x.code===$('#poStore').value);if(!$('#poCompanyName').value)$('#poCompanyName').value=DEFAULT_COMPANY_NAME;if(forceAddress||!existing||!$('#poAddress').value)$('#poAddress').value=branch?.address||'';refresh()};",
  'openPurchaseOrderEditor syncBranch'
);

// 6. Fix openPurchaseOrderDispatch header summary
mustReplace(
  "<span><small>Cabang tujuan</small><strong>'+esc(po.customerName||branch?.name||po.store)+'</strong></span>",
  "<span><small>Cabang tujuan</small><strong>'+esc(poBranchName(po))+'</strong></span>",
  'openPurchaseOrderDispatch branch summary'
);

// 7. Fix printWaybill DATA PENERIMA (Nama perusahaan + Cabang / customer)
mustReplace(
  "<h2>DATA PENERIMA</h2><span>Nama perusahaan</span><strong>PT JINGGA UNGGUL LOHJINAWI</strong><span>Cabang / customer</span><strong>${esc(po.customerName||storeName(po.store))}</strong>",
  "<h2>DATA PENERIMA</h2><span>Nama perusahaan</span><strong>${esc(poCompanyName(po))}</strong><span>Cabang / customer</span><strong>${esc(poBranchName(po))}</strong>",
  'printWaybill DATA PENERIMA'
);

// 8. Fix shipments() table row
mustReplace(
  "return '<tr><td><strong>'+esc(po.id)+'</strong><div class=\"panel-subtitle\">'+esc(po.pic||po.responsible||'—')+'</div></td><td><strong>'+esc(po.customerName||storeName(po.store))+'</strong><div class=\"panel-subtitle\">'+date(po.date)+'</div></td>",
  "return '<tr><td><strong>'+esc(po.id)+'</strong><div class=\"panel-subtitle\">'+esc(po.pic||po.responsible||'—')+'</div></td><td><strong>'+esc(poBranchName(po))+'</strong><div class=\"panel-subtitle\">'+date(po.date)+'</div></td>",
  'shipments() row customer'
);

// 9. Fix sales() waybillRows
mustReplace(
  "'<td><strong>'+esc(po.customerName||storeName(po.store))+'</strong></td>'+",
  "'<td><strong>'+esc(poBranchName(po))+'</strong></td>'+",
  'sales() waybillRow customer'
);

// 10. Fix global search to also search companyName & branchName
mustReplace(
  "shipment=data.shipments.find(item=>matches([item.id,item.status,storeName(item.store),item.shipTo].join(' ')))",
  "shipment=data.shipments.find(item=>matches([item.id,item.status,poBranchName(item),poCompanyName(item),item.shipTo].join(' ')))",
  'runGlobalSearch shipment matching'
);

// 11. Remove broken legacy poCustomerName submit/focusin hacks (lines ~2505-2509)
mustReplace(
  "  // Nama perusahaan pada PO boleh disesuaikan tanpa mengubah master cabang.\n" +
  "  // Field lama masih dipakai untuk kompatibilitas data, jadi aktifkan saat fokus\n" +
  "  // dan salin nilainya ke snapshot PO tepat sebelum handler submit berjalan.\n" +
  "  document.addEventListener('focusin',event=>{const input=event.target;if(input?.id==='poCustomerName'){input.readOnly=false;input.removeAttribute('readonly');input.name='poCustomerName'}},true);\n" +
  "  document.addEventListener('submit',event=>{const form=event.target;if(!(form instanceof HTMLFormElement)||!form.querySelector('#poCustomerName'))return;const input=form.querySelector('#poCustomerName'),storeCode=form.querySelector('#poStore')?.value,store=data.stores.find(item=>item.code===storeCode);if(!store||!input.value.trim())return;const previous=store.name;store.name=input.value.trim();queueMicrotask(()=>{store.name=previous})},true);",
  "  // Nama perusahaan dan cabang/customer kini disimpan terpisah secara native di openPurchaseOrderEditor.",
  'remove legacy poCustomerName focusin/submit store.name mutation hack'
);

// 12. Fix Excel export helpers (all 4 occurrences of po.customerName || storeName(po.store))
let exportReplacements = 0;
while (code.includes('po.customerName || storeName(po.store)')) {
  code = code.replace('po.customerName || storeName(po.store)', 'poBranchName(po)');
  exportReplacements++;
}
console.log('Replaced Excel export occurrences:', exportReplacements);
if (exportReplacements !== 4) {
  console.warn('Expected 4 Excel export occurrences, got:', exportReplacements);
}

// Also fix pic fallback in exportShipmentsData
if (code.includes("po.pic || '',")) {
  code = code.replace("po.pic || '',", "po.pic || po.responsible || '',");
  console.log('Fixed exportShipmentsData responsible fallback');
}

// 13. Remove broken legacy poCompanyObserver (lines ~3483-3505)
const obsTarget =
  "  // Purchase Order memakai nama perusahaan jaringan, bukan nama cabang, pada field yang tampil ke pengguna.\n" +
  "  const poCompanyObserver=new MutationObserver(()=>{\n" +
  "    const fields=$('#modalFields');\n" +
  "    if(!fields||!fields.querySelector('.po-editor'))return;\n" +
  "    const labels=[...fields.querySelectorAll('label')];\n" +
  "    const branchLabel=labels.find(item=>item.textContent.trim().startsWith('Cabang retail / customer'));\n" +
  "    const label=labels.find(item=>item.textContent.trim().startsWith('Nama customer'));\n" +
  "    const input=fields.querySelector('#poCustomerName');\n" +
  "    if(branchLabel)branchLabel.childNodes[0].nodeValue='Cabang retail';\n" +
  "    if(!label||!input)return;\n" +
  "    label.childNodes[0].nodeValue='Nama perusahaan';\n" +
  "    // Nama perusahaan adalah data PO yang boleh disesuaikan; jangan dibuat\n" +
  "    // read-only seperti snapshot nama cabang.\n" +
  "    input.readOnly=false;\n" +
  "    input.removeAttribute('readonly');\n" +
  "    input.name='poCustomerName';\n" +
  "    const branch=data.stores.find(item=>item.code===$('#poStore')?.value);\n" +
  "    const company=branch?.network||'Paperclip';\n" +
  "    // Jangan menimpa teks yang sedang diedit pengguna ketika observer\n" +
  "    // terpanggil karena perubahan DOM lain di dalam form.\n" +
  "    if(document.activeElement!==input && input.value!==company)input.value=company;\n" +
  "  });\n" +
  "  poCompanyObserver.observe(document.body,{childList:true,subtree:true});";

mustReplace(
  obsTarget,
  "  // Legacy poCompanyObserver dihapus karena Nama perusahaan dan Cabang / customer sudah terpisah bersih.",
  'remove legacy poCompanyObserver'
);

fs.writeFileSync(appPath, code, 'utf8');
console.log('Successfully updated app.js!');

// 14. Bump cache-busting version in index.html and warehouse/index.html
const newVer = '20261208-branch-company-fix-v1';
['index.html', 'warehouse/index.html'].forEach(rel => {
  const file = path.join(root, rel);
  let html = fs.readFileSync(file, 'utf8');
  html = html.replace(/20261123-cf-[a-zA-Z0-9\-]+/g, newVer);
  fs.writeFileSync(file, html, 'utf8');
  console.log(`Bumped version in ${rel} to ${newVer}`);
});
