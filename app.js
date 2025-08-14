'use strict';
// ====== State ======
const LS_KEY = 'bevstock_v1';
let state = loadState();
function uid() { return 'e' + Math.random().toString(36).slice(2) + Date.now().toString(36); }
// Remember last unit/initial during the session for faster adding
let __lastUnit = 'pcs';
let __lastInitial = 0;
// ====== Settings (persisted) ======
const DEFAULT_SETTINGS = {
  theme: 'auto',
  confirmDestructive: true,
  defaultTab: 'manage',
  eventNamePattern: 'Manifestation {year}',
  defaultUnit: 'pcs',
  defaultInitial: 0,
  rememberLast: true,
  duplicatePolicy: 'warn', // 'warn' | 'allow' | 'block'
  unitsPresets: 'btl, pcs',
  autoSelectInputs: true,
  csvDelimiter: ';',
  showTests: false,
  showDevClear: true,
  templates: [
    'Eau minérale | pcs',
    'Soda | pcs',
    'Bière | pcs',
    'Cidre | pcs',
    'Vin blanc | btl',
    'Vin rouge | btl',
    'Alcool fort | btl'
  ].join('\n'),
};
let settings = loadSettings();
// Apply theme as early as possible
function applyTheme(){
  try { document.documentElement.setAttribute('data-theme', settings.theme || 'auto'); } catch(_) {}
}
applyTheme();
// Temporarily force light theme for exports/printing; returns a function to restore previous theme
function pushLightTheme(){
  try{
    const html = document.documentElement;
    const prev = html.getAttribute('data-theme');
    html.setAttribute('data-theme','light');
    return function(){ try{ if (prev) html.setAttribute('data-theme', prev); else html.removeAttribute('data-theme'); }catch(_){} };
  }catch(_){ return function(){}; }
}
function loadState(){
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) {
      // Fresh install: start with zero events so we can show the start screen
      const st = { events: [], currentId: null };
      localStorage.setItem(LS_KEY, JSON.stringify(st));
      return st;
    }
    const st = JSON.parse(raw);
    if (!Array.isArray(st.events)) st.events = [];
    if (!st.events.length){ st.currentId = null; }
    if (st.events.length && (!st.currentId || !st.events.find(e => e.id === st.currentId))) st.currentId = st.events[0].id;
    return st;
  } catch (_) {
    return { events: [], currentId: null };
  }
}
function saveState(){ localStorage.setItem(LS_KEY, JSON.stringify(state)); }
function loadSettings(){
  try{
    const raw = localStorage.getItem(LS_KEY + '_settings');
    if (!raw) return { ...DEFAULT_SETTINGS };
    const obj = JSON.parse(raw);
    return { ...DEFAULT_SETTINGS, ...(obj||{}) };
  }catch(_){ return { ...DEFAULT_SETTINGS }; }
}
function saveSettings(){ try{ localStorage.setItem(LS_KEY + '_settings', JSON.stringify(settings)); }catch(_){ } }
function currentEvent(){ return state.events.find(e => e.id === state.currentId); }
const nz = v => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : 0; };
const esc = function(s){
  s = (s === null || s === undefined) ? '' : String(s);
  return s.replace(/[&<>"']/g, function(c){
    var map = {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
    return map[c] || c;
  });
};

// ====== Tabs ======
function setActiveTab(name){
  document.querySelectorAll('.tabbtn').forEach(b=>{
    const active = b.dataset.tab === name;
    b.classList.toggle('border-neutral-900', active);
    b.classList.toggle('font-medium', active);
    b.classList.toggle('text-neutral-900', active);
    b.classList.toggle('text-neutral-500', !active);
    b.setAttribute('aria-selected', String(active));
    b.setAttribute('tabindex', active ? '0' : '-1');
  });
  document.querySelectorAll('.tab').forEach(s=>s.classList.toggle('hidden', s.id !== `tab-${name}`));
  try { localStorage.setItem('activeTab', name); } catch(_){}
}

// ====== Header ======
function renderEventBar(){
  const sel = document.getElementById('eventSelect'); if (!sel) return;
  sel.innerHTML = '';
  for (const ev of state.events){
    const o = document.createElement('option'); o.value = ev.id; o.textContent = ev.name; sel.appendChild(o);
  }
  sel.value = state.currentId || '';
}

// ====== Setup ======
function renderSetup(){
  const list = document.getElementById('setupList'); if (!list) return;
  const ev = currentEvent(); list.innerHTML = '';
  if (!ev.items.length){
    list.innerHTML = '<div class="px-3 py-4 text-neutral-500 text-sm">Aucune boisson. Ajoute une ligne ci-dessus ou charge un modèle.</div>';
    return;
  }
  ev.items.forEach((it, idx)=>{
    const row = document.createElement('div'); row.className = 'flex flex-wrap items-center gap-2 px-3 py-3';
    row.innerHTML = `
      <input class="flex-1 min-w-[220px] rounded border border-neutral-300 px-3 py-2" value="${esc(it.name)}" placeholder="Nom"/>
      <input class="w-28 rounded border border-neutral-300 px-3 py-2" value="${esc(it.unit||'')}" placeholder="Unité"/>
      <input type="number" min="0" class="w-28 rounded border border-neutral-300 px-3 py-2 num" value="${nz(it.initial)}"/>
      <button class="tap rounded border px-3 py-2 border-neutral-300" title="Supprimer" aria-label="Supprimer">
        <span class="material-symbols-outlined text-[20px] leading-none" aria-hidden="true">delete</span>
      </button>`;
    const [nameEl,unitEl,initEl,delBtn]=row.querySelectorAll('input,button');
    nameEl.oninput=()=>{ it.name=nameEl.value; persistAndRefresh({manage:true, toast:'Nom mis à jour'}); };
    unitEl.oninput=()=>{ it.unit=unitEl.value; persistAndRefresh({manage:true, toast:'Unité mise à jour'}); };
    initEl.oninput=()=>{ it.initial=nz(initEl.value); persistAndRefresh({manage:true, report:true, toast:'Initial mis à jour'}); };
    initEl.onblur=()=>{ initEl.dispatchEvent(new Event('change')); };
    delBtn.onclick=()=>{ ev.items.splice(idx,1); saveState(); renderAll(); showToast('Ligne supprimée'); };
    nameEl.onfocus = ()=>{ try{nameEl.select();}catch(_){}};
    unitEl.onfocus = ()=>{ try{unitEl.select();}catch(_){}};
    initEl.onfocus = ()=>{ try{initEl.select();}catch(_){}};
    list.appendChild(row);
  });
}

// ====== Manage (helpers for delegation) ======
function ensureItemIds(ev){
  let changed=false;
  ev.items.forEach(function(it){ if(!it.id){ it.id = 'i_' + uid(); changed=true; } });
  if (changed) saveState();
}
function wireManageDelegation(){
  const wrap = document.getElementById('manageRows');
  if (!wrap || wrap.dataset.delegated) return;
  wrap.dataset.delegated = '1';
  // Select all on focus
  wrap.addEventListener('focusin', function(e){
    const inp = e.target && e.target.matches && e.target.matches('input[type="number"], input[type="text"]') ? e.target : null;
  if (inp && settings.autoSelectInputs){ try{ inp.select(); }catch(_){ } }
  });
  // Buttons
  wrap.addEventListener('click', function(e){
    const btn = e.target.closest('button'); if(!btn) return;
    const row = btn.closest('[data-item-id]'); if(!row) return;
    const id = row.getAttribute('data-item-id'); const ev = currentEvent();
    const it = ev && ev.items && ev.items.find(function(x){return x.id===id;}); if(!it) return;
    const role = btn.getAttribute('data-role');
    if (role === 'ord+1'){
      it.ordered = nz(it.ordered) + 1;
      persistAndRefresh({report:true, toast:'Enregistré'});
      row.querySelectorAll('input[data-role="ordered"]').forEach(function(inp){ inp.value = it.ordered; });
    }
    else if (role === 'rem-'){
      it.remaining = Math.max(0, nz(it.remaining) - 1);
      persistAndRefresh({report:true, toast:'Enregistré'});
      row.querySelectorAll('input[data-role="remaining"]').forEach(function(inp){ inp.value = it.remaining; });
    }
    else if (role === 'rem+'){
      it.remaining = nz(it.remaining) + 1;
      persistAndRefresh({report:true, toast:'Enregistré'});
      row.querySelectorAll('input[data-role="remaining"]').forEach(function(inp){ inp.value = it.remaining; });
    }
  });
  // Commit on change/blur (not every keypress)
  const commit = function(inp){
    const row = inp.closest('[data-item-id]'); if(!row) return;
    const id = row.getAttribute('data-item-id'); const ev = currentEvent();
    const it = ev && ev.items && ev.items.find(function(x){return x.id===id;}); if(!it) return;
    const role = inp.getAttribute('data-role');
    if (role === 'ordered'){ it.ordered = nz(inp.value); persistAndRefresh({report:true, toast:'Enregistré'}); }
    else if (role === 'remaining'){ it.remaining = nz(inp.value); persistAndRefresh({report:true, toast:'Enregistré'}); }
  };
  wrap.addEventListener('change', function(e){
    const inp = e.target && e.target.matches && e.target.matches('input[type="number"]') ? e.target : null;
    if (inp) commit(inp);
  });
  wrap.addEventListener('blur', function(e){
    const inp = e.target && e.target.matches && e.target.matches('input[type="number"]') ? e.target : null;
    if (inp) commit(inp);
  }, true);
}

// ====== Manage (render) ======
function manageRow(it){
  const div = document.createElement('div');
  div.className = 'p-3';
  div.setAttribute('data-item-id', it.id || '');
  div.innerHTML = `
    <div class="md:hidden">
      <div class="flex items-start justify-between gap-3">
        <div>
          <div class="font-medium text-base">${esc(it.name||'')}</div>
          <div class="text-xs text-neutral-500">${esc(it.unit||'')}</div>
        </div>
        <div class="text-right text-xs">Initial <span class="badge">${nz(it.initial)}</span></div>
      </div>
      <div class="mt-3 grid grid-cols-1 gap-3">
        <div>
          <div class="text-xs text-neutral-600 mb-1">Commandé +</div>
          <div class="flex items-center gap-2">
            <button class="tap rounded border px-4 py-2 border-neutral-300" data-role="ord+1">+1</button>
            <input type="number" min="0" class="flex-1 min-w-[120px] num rounded border border-neutral-300 px-3 py-2" data-role="ordered" value="${nz(it.ordered)}" />
          </div>
        </div>
        <div>
          <div class="text-xs text-neutral-600 mb-1">Restant</div>
          <div class="flex items-center gap-2">
            <button class="tap rounded border px-4 py-2 border-neutral-300" data-role="rem-">−</button>
            <input type="number" min="0" class="flex-1 min-w-[120px] num rounded border border-neutral-300 px-3 py-2" data-role="remaining" value="${nz(it.remaining)}" />
            <button class="tap rounded border px-4 py-2 border-neutral-300" data-role="rem+">+</button>
          </div>
        </div>
      </div>
    </div>
    <div class="hidden md:grid grid-cols-12 items-center">
      <div class="col-span-4 px-3 py-2">
        <div class="font-medium">${esc(it.name||'')}</div>
        <div class="text-xs text-neutral-500">${esc(it.unit||'')}</div>
      </div>
      <div class="col-span-2 px-3 py-2 text-right">${nz(it.initial)}</div>
      <div class="col-span-3 px-3 py-2">
        <div class="flex items-center justify-end gap-2">
          <button class="tap rounded border px-3 py-2 border-neutral-300" data-role="ord+1">+1</button>
          <input type="number" min="0" class="w-24 num rounded border border-neutral-300 px-2 py-2" data-role="ordered" value="${nz(it.ordered)}" />
        </div>
      </div>
      <div class="col-span-3 px-3 py-2">
        <div class="flex items-center justify-end gap-2">
          <button class="tap rounded border px-3 py-2 border-neutral-300" data-role="rem-">−</button>
          <input type="number" min="0" class="w-24 num rounded border border-neutral-300 px-2 py-2" data-role="remaining" value="${nz(it.remaining)}" />
          <button class="tap rounded border px-3 py-2 border-neutral-300" data-role="rem+">+</button>
        </div>
      </div>
    </div>`;
  return div;
}
function renderManage(){
  const wrap = document.getElementById('manageRows'); if (!wrap) return; wrap.innerHTML = '';
  const ev = currentEvent(); if (!ev) return; ensureItemIds(ev);
  if (!ev.items.length){
    wrap.innerHTML = '<div class="px-3 py-4 text-neutral-500 text-sm">Aucune boisson. Ajoute des éléments dans “Créer le stock”.</div>';
    return;
  }
  ev.items.forEach(function(it){ wrap.appendChild(manageRow(it)); });
  wireManageDelegation();
}

// ====== Report ======
function computeRows(ev){
  return ev.items.map(it=>{
    const initial=nz(it.initial), ordered=nz(it.ordered), remaining=nz(it.remaining);
    const total=initial+ordered, sold=Math.max(0,total-remaining);
    return {name:it.name,unit:it.unit||'',initial,ordered,total,remaining,sold};
  });
}
const sum=(a,k)=>a.reduce((x,y)=>x+(y[k]||0),0);
function renderReport(){
  const ev=currentEvent(), wrap=document.getElementById('reportTableWrap'); if (!wrap) return; wrap.innerHTML='';
  if(!ev || !ev.items.length){wrap.innerHTML='<div class="px-3 py-4 text-neutral-500 text-sm">Aucune donnée.</div>';return;}
  const rows=computeRows(ev), t={initial:sum(rows,'initial'),ordered:sum(rows,'ordered'),total:sum(rows,'total'),remaining:sum(rows,'remaining'),sold:sum(rows,'sold')};
  const table=document.createElement('table'); table.className='min-w-full text-sm';
  table.innerHTML=`
    <thead class="bg-neutral-50">
      <tr class="text-left">
        <th class="px-3 py-2">Boisson</th><th class="px-3 py-2">Unité</th>
        <th class="px-3 py-2 text-right">Initial</th><th class="px-3 py-2 text-right">Commandé +</th>
        <th class="px-3 py-2 text-right">Total</th><th class="px-3 py-2 text-right">Restant</th>
        <th class="px-3 py-2 text-right">Vendu</th>
      </tr>
    </thead>
    <tbody>
      ${rows.map(r=>`<tr class="border-t">
        <td class="px-3 py-2">${esc(r.name)}</td><td class="px-3 py-2">${esc(r.unit)}</td>
        <td class="px-3 py-2 text-right">${r.initial}</td><td class="px-3 py-2 text-right">${r.ordered}</td>
        <td class="px-3 py-2 text-right">${r.total}</td><td class="px-3 py-2 text-right">${r.remaining}</td>
        <td class="px-3 py-2 text-right">${r.sold}</td></tr>`).join('')}
    </tbody>
    <tfoot class="bg-neutral-50 border-t">
      <tr class="font-medium">
        <td class="px-3 py-2" colspan="2">TOTAL</td>
        <td class="px-3 py-2 text-right">${t.initial}</td><td class="px-3 py-2 text-right">${t.ordered}</td>
        <td class="px-3 py-2 text-right">${t.total}</td><td class="px-3 py-2 text-right">${t.remaining}</td>
        <td class="px-3 py-2 text-right">${t.sold}</td>
      </tr>
    </tfoot>`;
  wrap.appendChild(table);
}

// ====== Import / Export ======
function safeFile(name){
  var base = (name===null||name===undefined||name==='') ? 'export' : String(name);
  try {
    return base.replace(/[^\p{L}\p{N}_-]+/gu,'_');
  } catch(e) {
    return base.replace(/[^A-Za-z0-9_-]+/g,'_');
  }
}
function download(content,name,type){const b=new Blob([content],{type});const u=URL.createObjectURL(b);const a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),500);}
function exportJSON(){
  download(JSON.stringify(state,null,2),`${safeFile(currentEvent().name)}_stock.json`,'application/json;charset=utf-8');
  showToast('Export JSON prêt');
}
function exportCSV(){
  const ev=currentEvent(), rows=computeRows(ev);
  const head=['Boisson','Unité','Initial','Commandé +','Total','Restant','Vendu'];
  const escCSV=function(v){ const s= (v===null||v===undefined)?'':String(v); return /[";\n,]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s; };
  const delim = settings.csvDelimiter || ';';
  const lines=[head.map(escCSV).join(delim),
    ...rows.map(r=>[r.name,r.unit,r.initial,r.ordered,r.total,r.remaining,r.sold].map(escCSV).join(delim)),
    ['TOTAL','',sum(rows,'initial'),sum(rows,'ordered'),sum(rows,'total'),sum(rows,'remaining'),sum(rows,'sold')].map(escCSV).join(delim)
  ];
  download(lines.join('\n'), `${safeFile(ev.name)}_rapport.csv`, 'text/csv;charset=utf-8');
  showToast('Export CSV prêt');
}
// Export TXT (tab-delimited)
function exportTXT(){
  const ev=currentEvent(), rows=computeRows(ev);
  const head=['Boisson','Unité','Initial','Commandé +','Total','Restant','Vendu'];
  const lines=[head.join('\t'),
    ...rows.map(r=>[r.name,r.unit,r.initial,r.ordered,r.total,r.remaining,r.sold].join('\t')),
    ['TOTAL','',sum(rows,'initial'),sum(rows,'ordered'),sum(rows,'total'),sum(rows,'remaining'),sum(rows,'sold')].join('\t')
  ];
  download(lines.join('\n'), `${safeFile(ev.name)}_rapport.txt`, 'text/plain;charset=utf-8');
  showToast('Export TXT prêt');
}
// Export XLSX via SheetJS
function exportXLSX(){
  try{
    const ev=currentEvent(), rows=computeRows(ev);
    const data=[["Boisson","Unité","Initial","Commandé +","Total","Restant","Vendu"],
      ...rows.map(r=>[r.name,r.unit,r.initial,r.ordered,r.total,r.remaining,r.sold]),
      ["TOTAL","",sum(rows,'initial'),sum(rows,'ordered'),sum(rows,'total'),sum(rows,'remaining'),sum(rows,'sold')]
    ];
    const ws = XLSX.utils.aoa_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Rapport');
    const wbout = XLSX.write(wb, {bookType:'xlsx', type:'array'});
    download(new Uint8Array(wbout), `${safeFile(ev.name)}_rapport.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    showToast('Export XLSX prêt');
  }catch(_){ showToast('Erreur export XLSX','err'); }
}
// Export PDF via html2pdf.js (render current report table)
function exportPDF(){
  try{
  // Ensure report content is ready
  setActiveTab('report'); renderReport();
  const popTheme = pushLightTheme();
    const ev = currentEvent();
    // Build a temporary export container that mimics print header/footer
    const container = document.createElement('div');
    container.id = 'pdf-export-container';
    Object.assign(container.style, {
      background: '#fff', color: '#000', padding: '12px',
      fontFamily: 'system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif',
      fontSize: '12px'
    });
    // Header (same title as print)
    const h = document.createElement('h2');
    h.textContent = 'Rapport de stock';
    Object.assign(h.style, { fontSize: '18px', fontWeight: '600', margin: '0 0 8px 0' });
    container.appendChild(h);
    // Table clone
    const table = document.querySelector('#reportTableWrap table');
    if (table) {
      const clone = table.cloneNode(true);
      clone.style.width = '100%';
      clone.style.borderCollapse = 'collapse';
      // Ensure basic cell padding when outside print CSS
      clone.querySelectorAll('th,td').forEach(function(td){ td.style.padding = '6px 8px'; td.style.borderTop = td.closest('thead, tfoot') ? '' : '1px solid #e5e7eb'; });
      container.appendChild(clone);
    }
    // Footer (same info as print)
    const footer = document.createElement('div');
    Object.assign(footer.style, { display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      fontSize: '11px', color: '#444', borderTop: '1px solid #ddd', padding: '8px 12px', marginTop: '12px' });
    const left = document.createElement('div'); left.textContent = ev ? (ev.name || '') : '';
    const right = document.createElement('div');
    (function(){ const now=new Date(); const fmt=new Intl.DateTimeFormat('fr-CH',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}); right.textContent = 'Généré le ' + fmt.format(now); })();
    footer.appendChild(left); footer.appendChild(right);
    container.appendChild(footer);
    document.body.appendChild(container);
    const opt = {
      margin:       10,
      filename:     `${safeFile(ev ? ev.name : 'rapport')}_rapport.pdf`,
      image:        { type: 'jpeg', quality: 0.98 },
      html2canvas:  { scale: 2, useCORS: true },
      jsPDF:        { unit: 'mm', format: 'a4', orientation: 'landscape' }
    };
    const worker = html2pdf().set(opt).from(container).save();
    if (worker && typeof worker.then === 'function') {
      worker.then(function(){ try{ container.remove(); }catch(_){ } try{ popTheme(); }catch(_){ } });
    } else {
      setTimeout(function(){ try{ container.remove(); }catch(_){ } try{ popTheme(); }catch(_){ } }, 1000);
    }
    showToast('Export PDF en cours…');
  }catch(_){ showToast('Erreur export PDF','err'); }
}
// Prepare print info (event name + Swiss-formatted datetime)
function preparePrintFooter(){
  const ev = currentEvent();
  const left = document.getElementById('printFooterLeft');
  const right = document.getElementById('printFooterRight');
  if (!left || !right) return;
  const now = new Date();
  const fmt = new Intl.DateTimeFormat('fr-CH', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
  });
  const ts = fmt.format(now); // e.g., 14.08.2025, 21:37:05
  left.textContent = ev ? (ev.name || '') : '';
  right.textContent = `Généré le ${ts}`;
}
function importJSON(file, cb){
  const fr=new FileReader();
  fr.onload=function(){
    try{ const obj=JSON.parse(String(fr.result)); if(!obj||!obj.events) throw new Error('missing events'); cb && cb(null, obj); }
    catch(err){ cb && cb(err||new Error('invalid json')); }
  };
  fr.onerror=function(){ cb && cb(new Error('read error')); };
  fr.readAsText(file,'utf-8');
}

// ====== Import Modal Logic ======
function openImportModal(){
  const modal = document.getElementById('importModal');
  if (!modal) return;
  modal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  const drop = document.getElementById('importDrop');
  const fileInput = document.getElementById('importFileInput');
  const chooseBtn = document.getElementById('chooseJsonBtn');
  const confirmBtn = document.getElementById('confirmImportBtn');
  const preview = document.getElementById('importPreview');
  const previewBody = document.getElementById('importPreviewBody');

  let parsed = null;

  function resetPreview(){ parsed=null; preview.classList.add('hidden'); previewBody.innerHTML=''; confirmBtn.disabled = true; }
  resetPreview();

  function validateStructure(obj){
    if (!obj || typeof obj !== 'object') return 'Objet JSON attendu';
    if (!Array.isArray(obj.events)) return 'Champ "events" manquant ou invalide';
    if (obj.events.length === 0) return 'Aucun évènement dans le fichier';
    // Normalize items and ids
    obj.events.forEach(function(ev){
      if (!Array.isArray(ev.items)) ev.items = [];
      ev.items.forEach(function(it){
        it.name = it.name || '';
        it.unit = it.unit || '';
        it.initial = nz(it.initial);
        it.ordered = nz(it.ordered);
        it.remaining = nz(it.remaining);
        if (!it.id) it.id = 'i_' + uid();
      });
      if (!ev.id) ev.id = uid();
      ev.name = ev.name || 'Manifestation';
    });
    if (!obj.currentId || !obj.events.find(function(e){return e.id===obj.currentId;})){
      obj.currentId = obj.events[0].id;
    }
    return null;
  }

  function showPreview(obj){
    const evs = Array.isArray(obj.events) ? obj.events : [];
    const totalEvents = evs.length;
    const totalItems = evs.reduce(function(a, e){ return a + (Array.isArray(e.items) ? e.items.length : 0); }, 0);
    const firstWithItems = evs.find(function(e){ return (e.items && e.items.length); }) || evs[0];
    const exampleItems = (firstWithItems && firstWithItems.items) ? firstWithItems.items : [];
    const countItems = exampleItems.length;
    const itemsPreview = exampleItems.slice(0, Math.min(5, countItems)).map(function(it){
      return `<li>${esc(it.name)} <span class="text-neutral-500 text-xs">(${esc(it.unit||'')})</span> — init ${nz(it.initial)}, ord ${nz(it.ordered)}, rest ${nz(it.remaining)}</li>`;
    }).join('');
    const eventsList = evs.slice(0, 5).map(function(e, i){
      const c = (e.items && e.items.length) || 0;
      return `<li>${i+1}. ${esc(e.name||'Évènement')} <span class="text-neutral-500 text-xs">(${c} éléments)</span></li>`;
    }).join('');
    previewBody.innerHTML = `
      <div class="rounded border border-neutral-200 bg-white">
        <div class="px-3 py-2 border-b text-sm">${totalEvents} évènement(s), ${totalItems} élément(s) au total</div>
        <div class="p-3">
          <div class="mb-2 text-sm font-medium">Évènements</div>
          <ul class="list-disc ml-6 space-y-1">${eventsList || '<li class="text-neutral-500">Aucun évènement</li>'}</ul>
          <div class="mt-4 mb-2 text-sm font-medium">Exemple d'éléments (${esc((firstWithItems && firstWithItems.name) || 'Aucun')})</div>
          <ul class="list-disc ml-6 space-y-1">${itemsPreview || '<li class="text-neutral-500">Aucun élément</li>'}</ul>
        </div>
      </div>
      <p class="mt-2 text-xs text-neutral-500">Remarque: l'import remplace toutes les données actuelles.</p>
    `;
    preview.classList.remove('hidden');
    confirmBtn.disabled = false;
  }

  function onFiles(files){
    if (!files || !files.length) return;
    const f = files[0];
    if (!/json$/i.test(f.name) && !/json/.test(f.type)){
      showToast('Fichier non JSON','err'); return;
    }
    importJSON(f, function(err, obj){
      if (err){ showToast('JSON invalide','err'); resetPreview(); return; }
      const reason = validateStructure(obj);
      if (reason){ showToast(reason,'err'); resetPreview(); return; }
      parsed = obj;
      showPreview(parsed);
    });
  }

  function close(){
    modal.classList.add('hidden');
    document.body.style.overflow = '';
    modal.removeEventListener('keydown', onKey);
  }
  function onKey(e){ if (e.key==='Escape'){ close(); } }
  modal.addEventListener('keydown', onKey);

  modal.addEventListener('click', function(e){
    const t = e.target;
    const closer = t && (t.closest ? t.closest('[data-close="1"]') : null);
    if (closer) close();
  });
  chooseBtn.onclick = function(e){ e.preventDefault(); e.stopPropagation(); fileInput.click(); };
  fileInput.onchange = function(){ onFiles(fileInput.files); };
  // attach drag listeners once
  if (!drop.dataset.wired){
    ['dragenter','dragover'].forEach(function(evt){
      drop.addEventListener(evt, function(e){ e.preventDefault(); e.stopPropagation(); drop.classList.add('ring-2','ring-neutral-400'); });
    });
    ['dragleave','drop'].forEach(function(evt){
      drop.addEventListener(evt, function(e){ e.preventDefault(); e.stopPropagation(); drop.classList.remove('ring-2','ring-neutral-400'); });
    });
    drop.addEventListener('drop', function(e){ onFiles(e.dataTransfer && e.dataTransfer.files); });
    drop.addEventListener('click', function(e){ if (e.target === drop) { e.preventDefault(); fileInput.click(); } });
    drop.dataset.wired = '1';
  }

  confirmBtn.onclick = function(){
    if (!parsed) return;
    if (!confirm("Confirmer l'import et remplacer les données existantes ?")) return;
    state = parsed;
    saveState();
    renderAll();
    showToast('Import OK');
    close();
  };
}

// ====== Templates + Tests ======
function loadTemplate(){
  const ev = currentEvent();
  const lines = String(settings.templates || DEFAULT_SETTINGS.templates).split(/\r?\n/);
  const parsed = lines.map(function(line){
    const s = line.trim(); if (!s) return null;
    const parts = s.split('|');
    const name = (parts[0]||'').trim();
    const unit = (parts[1]||'').trim();
    if (!name) return null;
    return { name: name, unit: unit || (settings.defaultUnit||'') };
  }).filter(Boolean);
  parsed.forEach(function(t){ ev.items.push({ id:'i_'+uid(), name:t.name, unit:t.unit, initial:0, ordered:0, remaining:0 }); });
  saveState(); renderAll();
}
function runTests(){
  const out=[]; const assert=(n,c)=>out.push((c?'✅ ':'❌ ')+n);
  const r=computeRows({items:[{name:'Test',unit:'u',initial:10,ordered:6,remaining:5}]});
  assert('calcul vendu = 11',(r[0].sold===11));
  assert('safeFile nettoie', !/!/.test(safeFile('Fête 2025!')));
  const r2=computeRows({items:[{name:'A',unit:'u',initial:1,ordered:2,remaining:1}]});
  assert('somme total',(r2[0].total===3));
  const pre=document.getElementById('testOutput'); if (pre){ pre.textContent=out.join('\n'); pre.classList.remove('hidden'); }
}

// ====== Wiring ======
function renderAll(){
  const hasEvents = Array.isArray(state.events) && state.events.length > 0 && currentEvent();
  // Toggle header controls, tabs, footer, and start section
  const controls = document.getElementById('eventControls'); if (controls) controls.classList.toggle('hidden', !hasEvents);
  const nav = document.getElementById('tabsNav'); if (nav) nav.classList.toggle('hidden', !hasEvents);
  const footer = document.getElementById('appFooter'); if (footer) footer.classList.toggle('hidden', !hasEvents);
  const startSec = document.getElementById('tab-start'); if (startSec) startSec.classList.toggle('hidden', !!hasEvents);
  // Only hide app sections when no events; otherwise leave current tab visibility as set by setActiveTab
  if (!hasEvents) { ['setup','manage','report'].forEach(function(name){ const el=document.getElementById('tab-'+name); if (el) el.classList.add('hidden'); }); }

  if (typeof window !== 'undefined'){
    if (typeof window.renderEventBar === 'function') window.renderEventBar();
    if (hasEvents && typeof window.renderSetup === 'function') window.renderSetup();
    if (hasEvents && typeof window.renderManage === 'function') window.renderManage();
    if (hasEvents && typeof window.renderReport === 'function') window.renderReport();
  } else {
    try{ renderEventBar(); }catch(_){ }
    if (hasEvents){ try{ renderSetup(); }catch(_){ } try{ renderManage(); }catch(_){ } try{ renderReport(); }catch(_){ } }
  }
  // Apply dev toggles
  const devBtn = document.getElementById('devClearLsBtn'); if (devBtn) devBtn.classList.toggle('hidden', !settings.showDevClear);
  const testsBtn = document.getElementById('runTestsBtn'); if (testsBtn) testsBtn.classList.toggle('hidden', !settings.showTests);
}

// expose renderer functions on window for safe external access
try{
  if (typeof window !== 'undefined'){
    window.renderEventBar = renderEventBar;
    window.renderSetup = renderSetup;
    window.renderManage = renderManage;
    window.renderReport = renderReport;
  }
}catch(_){ }

function wireUI(){
  document.querySelectorAll('.tabbtn').forEach(function(b){ b.addEventListener('click',function(){ setActiveTab(b.dataset.tab); }); });
  try { setActiveTab(localStorage.getItem('activeTab') || (settings.defaultTab || 'manage')); } catch(_) { setActiveTab(settings.defaultTab || 'manage'); }

  const sel=document.getElementById('eventSelect');
  sel.addEventListener('change',function(){ state.currentId=sel.value; saveState(); renderAll(); showToast('Événement changé'); });
  document.getElementById('addEventBtn').onclick=function(){ const name=prompt('Nom de la manifestation ?','Nouvel événement'); if(!name) return; const ev={id:uid(),name:name,items:[]}; state.events.push(ev); state.currentId=ev.id; saveState(); renderAll(); showToast('Événement créé'); };
  document.getElementById('renEventBtn').onclick=function(){ const ev=currentEvent(); if(!ev) return; const name=prompt('Renommer la manifestation :', ev.name || ''); if(!name) return; ev.name = name.trim(); saveState(); renderEventBar(); showToast('Nom modifié'); document.title = 'Beverage management for event — ' + ev.name; };
  const startForm = document.getElementById('startForm');
  if (startForm){
    startForm.addEventListener('submit', function(e){
      e.preventDefault();
      const inp = document.getElementById('startEventName');
      const name = (inp && inp.value.trim()) || 'Nouvelle manifestation';
      const ev = { id: uid(), name: name, items: [] };
      state.events.push(ev);
      state.currentId = ev.id;
      saveState();
      renderAll();
      setActiveTab('setup');
      showToast('Événement créé');
    });
  }
  document.getElementById('delEventBtn').onclick=function(){
    const ev = currentEvent();
    if (!ev) return;
    if (settings.confirmDestructive){ if (!confirm(`Supprimer "${ev.name || 'Évènement'}" ?`)) return; }
    // find index before deletion
    const idx = state.events.findIndex(function(e){ return e.id === ev.id; });
    state.events = state.events.filter(function(e){ return e.id !== ev.id; });
    if (state.events.length === 0){
      state.currentId = null; // allow zero-event state
    } else {
      // prefer next at same index, else previous (last)
      const next = state.events[idx] || state.events[state.events.length - 1];
      state.currentId = next.id;
    }
    saveState();
    renderAll();
    const cur = currentEvent();
  document.title = 'Beverage management for event' + (cur ? ' — ' + (cur.name || '') : '');
    showToast('Évènement supprimé');
  };
  sel.addEventListener('dblclick', function(){ const ev=currentEvent(); if(!ev) return; const name=prompt('Renommer la manifestation :', ev.name || ''); if(!name) return; ev.name=name.trim(); saveState(); renderEventBar(); showToast('Nom modifié'); document.title = 'Beverage management for event — ' + ev.name; });

  document.getElementById('clearAllBtn').onclick=function(){ if(!settings.confirmDestructive || confirm('Effacer toutes les boissons ?')){ currentEvent().items=[]; saveState(); renderAll(); showToast('Liste vidée'); } };
  document.getElementById('loadTemplateBtn').onclick=function(){ loadTemplate(); showToast('Modèles chargés'); };
  document.getElementById('resetRemainBtn').onclick=function(){ const ev=currentEvent(); ev.items.forEach(function(i){ i.remaining=nz(i.initial); }); persistAndRefresh({manage:true, toast:'Restant = Initial'}); };
  // Advanced add: toggle panel
  (function(){
    const toggle = document.getElementById('toggleAdvancedAdd');
    const adv = document.getElementById('advAdd');
    if (toggle && adv){
      toggle.addEventListener('click', function(e){
        e.preventDefault();
        const open = !adv.classList.contains('hidden');
        if (open){ adv.classList.add('hidden'); toggle.setAttribute('aria-expanded','false'); toggle.textContent = 'Plus d’options'; }
        else { adv.classList.remove('hidden'); toggle.setAttribute('aria-expanded','true'); toggle.textContent = 'Moins d’options'; }
      });
    }
  })();
  // Add item with remembered defaults and duplicate check
  function addItemCore(keepName){
    const nameEl = document.getElementById('newItemName');
    const unitEl = document.getElementById('newItemUnit');
    const initEl = document.getElementById('newItemInit');
    const name = (nameEl && nameEl.value || '').trim();
    if (!name) { alert('Nom manquant'); if (nameEl) nameEl.focus(); return; }
    const unit = (unitEl && unitEl.value) ? unitEl.value.trim() : (settings.rememberLast ? __lastUnit : (settings.defaultUnit||''));
    const init = nz((initEl && initEl.value) ? initEl.value : (settings.rememberLast ? __lastInitial : (settings.defaultInitial || 0)));
    const ev = currentEvent();
    // duplicate check (case-insensitive)
    const dup = ev.items.find(function(i){ return (i.name||'').trim().toLowerCase() === name.toLowerCase(); });
    if (dup){
      if (settings.duplicatePolicy === 'block'){ alert('Doublon interdit. Modifie le nom.'); return; }
      if (settings.duplicatePolicy === 'warn' && !confirm('Un élément avec ce nom existe déjà. Ajouter quand même ?')) { return; }
    }
    ev.items.push({ id:'i_'+uid(), name:name, unit:unit, initial:init, ordered:0, remaining:0 });
    // remember defaults for session
    if (settings.rememberLast){ __lastUnit = unit || __lastUnit; __lastInitial = init; }
    saveState();
    renderAll();
    showToast('Ajouté');
    if (nameEl && !keepName){ nameEl.value=''; nameEl.focus(); }
  }
  document.getElementById('addItemBtn').onclick=function(e){ e.preventDefault(); addItemCore(false); };
  // Keyboard shortcuts: Enter add, Cmd/Ctrl+Enter add and keep name
  const nameEl = document.getElementById('newItemName');
  if (nameEl){
    nameEl.addEventListener('keydown', function(e){
      if (e.key === 'Enter'){
        e.preventDefault();
        const keep = !!(e.metaKey || e.ctrlKey);
        addItemCore(keep);
      }
    });
  }

  // Robust delegated actions for toolbar buttons
  document.addEventListener('click', function(e){
    const el = e.target;
    const match = (sel)=> el.matches && el.matches(sel) ? el : (el.closest ? el.closest(sel) : null);
    let n;
    if ((n = match('#exportJsonBtn'))) { e.preventDefault(); try{ exportJSON(); }catch(_){ showToast('Erreur export JSON','err'); } }
  else if ((n = match('#openImportBtn'))) { e.preventDefault(); try{ openImportModal(); }catch(_){ showToast('Erreur import','err'); } }
    else if ((n = match('#exportMainBtn'))) { e.preventDefault(); try{ exportPDF(); }catch(_){ showToast('Erreur export PDF','err'); } }
    else if ((n = match('#exportMenuBtn'))) { e.preventDefault(); const m=document.getElementById('exportMenu'); const btn=document.getElementById('exportMenuBtn'); const open=!m.classList.contains('hidden'); m.classList.toggle('hidden', open); btn.setAttribute('aria-expanded', String(!open)); }
    else if ((n = match('#exportCsvOpt'))) { e.preventDefault(); try{ exportCSV(); }catch(_){ showToast('Erreur export CSV','err'); } document.getElementById('exportMenu').classList.add('hidden'); }
    else if ((n = match('#exportXlsxOpt'))) { e.preventDefault(); try{ exportXLSX(); }catch(_){ showToast('Erreur export XLSX','err'); } document.getElementById('exportMenu').classList.add('hidden'); }
    else if ((n = match('#exportTxtOpt'))) { e.preventDefault(); try{ exportTXT(); }catch(_){ showToast('Erreur export TXT','err'); } document.getElementById('exportMenu').classList.add('hidden'); }
  else if ((n = match('#printBtn'))) { e.preventDefault(); try{ setActiveTab('report'); renderReport(); preparePrintFooter(); window.print(); showToast('Ouverture impression'); }catch(_){ showToast('Erreur impression','err'); } }
    else if ((n = match('#runTestsBtn'))) { e.preventDefault(); try{ runTests(); showToast('Tests exécutés'); }catch(_){ showToast('Erreur tests','err'); } }
  else if ((n = match('#devClearLsBtn'))) { e.preventDefault(); if (confirm('Supprimer toutes les données locales ?')) { try{ localStorage.removeItem(LS_KEY); }catch(_){}; location.reload(); } }
  }, true);

  // Close export menu on outside click/escape
  document.addEventListener('click', function(e){
    const menu = document.getElementById('exportMenu');
    const split = document.getElementById('exportSplit');
    if (!menu || !split || menu.classList.contains('hidden')) return;
    if (!split.contains(e.target)) menu.classList.add('hidden');
  });
  document.addEventListener('keydown', function(e){ if (e.key==='Escape'){ const m=document.getElementById('exportMenu'); if (m) m.classList.add('hidden'); }});

  // ===== Settings modal =====
  const settingsModal = document.getElementById('settingsModal');
  const openSettingsBtn = document.getElementById('openSettingsBtn');
  function openSettings(){ if (!settingsModal) return; settingsModal.classList.remove('hidden'); document.body.style.overflow='hidden'; syncSettingsUI(); }
  function closeSettings(){ if (!settingsModal) return; settingsModal.classList.add('hidden'); document.body.style.overflow=''; }
  function syncSettingsUI(){
    const g=(id)=>document.getElementById(id);
    if (g('set_theme')) g('set_theme').value = settings.theme;
    if (g('set_confirmDestructive')) g('set_confirmDestructive').checked = !!settings.confirmDestructive;
    if (g('set_defaultTab')) g('set_defaultTab').value = settings.defaultTab;
    if (g('set_eventNamePattern')) g('set_eventNamePattern').value = settings.eventNamePattern;
    if (g('set_defaultUnit')) g('set_defaultUnit').value = settings.defaultUnit;
    if (g('set_defaultInitial')) g('set_defaultInitial').value = settings.defaultInitial;
    if (g('set_rememberLast')) g('set_rememberLast').checked = !!settings.rememberLast;
    if (g('set_duplicatePolicy')) g('set_duplicatePolicy').value = settings.duplicatePolicy;
    if (g('set_unitsPresets')) g('set_unitsPresets').value = settings.unitsPresets;
    if (g('set_autoSelectInputs')) g('set_autoSelectInputs').checked = !!settings.autoSelectInputs;
    if (g('set_csvDelimiter')) g('set_csvDelimiter').value = settings.csvDelimiter;
    if (g('set_showTests')) g('set_showTests').checked = !!settings.showTests;
    if (g('set_showDevClear')) g('set_showDevClear').checked = !!settings.showDevClear;
  if (g('set_templates')) g('set_templates').value = settings.templates || DEFAULT_SETTINGS.templates;
  }
  function collectSettings(){
    const g=(id)=>document.getElementById(id);
  if (g('set_theme')) settings.theme = g('set_theme').value;
    if (g('set_confirmDestructive')) settings.confirmDestructive = !!g('set_confirmDestructive').checked;
    if (g('set_defaultTab')) settings.defaultTab = g('set_defaultTab').value;
    if (g('set_eventNamePattern')) settings.eventNamePattern = g('set_eventNamePattern').value || DEFAULT_SETTINGS.eventNamePattern;
    if (g('set_defaultUnit')) settings.defaultUnit = (g('set_defaultUnit').value || 'pcs').trim();
    if (g('set_defaultInitial')) settings.defaultInitial = nz(g('set_defaultInitial').value);
    if (g('set_rememberLast')) settings.rememberLast = !!g('set_rememberLast').checked;
    if (g('set_duplicatePolicy')) settings.duplicatePolicy = g('set_duplicatePolicy').value;
    if (g('set_unitsPresets')) settings.unitsPresets = g('set_unitsPresets').value || DEFAULT_SETTINGS.unitsPresets;
    if (g('set_autoSelectInputs')) settings.autoSelectInputs = !!g('set_autoSelectInputs').checked;
    if (g('set_csvDelimiter')) settings.csvDelimiter = g('set_csvDelimiter').value || ';';
    if (g('set_showTests')) settings.showTests = !!g('set_showTests').checked;
    if (g('set_showDevClear')) settings.showDevClear = !!g('set_showDevClear').checked;
  if (g('set_templates')) settings.templates = g('set_templates').value || DEFAULT_SETTINGS.templates;
    saveSettings();
  // Apply theme instantly if changed
  applyTheme();
  // Update datalist presets for advanced add
  const dl = document.getElementById('unitPresets'); if (dl){ dl.innerHTML=''; (settings.unitsPresets.split(',').map(s=>s.trim()).filter(Boolean)).forEach(v=>{ const opt=document.createElement('option'); opt.value=v; dl.appendChild(opt); }); }
  try{ showToast('Paramètres enregistrés'); }catch(_){ }
  }
  if (openSettingsBtn){ openSettingsBtn.addEventListener('click', function(e){ e.preventDefault(); openSettings(); }); }
  if (settingsModal){
  settingsModal.addEventListener('click', function(e){ const t=e.target; const btn = t && (t.closest ? t.closest('[data-settings-close="1"]') : null); if (btn) closeSettings(); });
    settingsModal.addEventListener('keydown', function(e){ if (e.key==='Escape') closeSettings(); });
    // section navigation
    settingsModal.querySelectorAll('[data-settings-nav]').forEach(function(btn){ btn.addEventListener('click', function(){
      const target = btn.getAttribute('data-settings-nav');
      settingsModal.querySelectorAll('[data-settings-section]').forEach(function(sec){ sec.classList.toggle('hidden', sec.getAttribute('data-settings-section')!==target); });
      settingsModal.querySelectorAll('[data-settings-nav]').forEach(function(b){ b.classList.remove('bg-neutral-200'); });
      btn.classList.add('bg-neutral-200');
    }); });
    // default open first section
    const first = settingsModal.querySelector('[data-settings-nav]'); if (first) first.click();
  // Persist on input changes
  settingsModal.querySelectorAll('input, select, textarea').forEach(function(el){ el.addEventListener('change', function(){ collectSettings(); renderAll(); }); });
  // Reset templates to defaults
  const rt = settingsModal.querySelector('#resetTemplatesBtn');
  if (rt) rt.addEventListener('click', function(e){ e.preventDefault(); settings.templates = DEFAULT_SETTINGS.templates; saveSettings(); syncSettingsUI(); showToast('Modèles restaurés'); });
  }

  // Initialize unit presets datalist using settings on load
  (function(){ const dl = document.getElementById('unitPresets'); if (dl){ dl.innerHTML=''; (settings.unitsPresets.split(',').map(s=>s.trim()).filter(Boolean)).forEach(v=>{ const opt=document.createElement('option'); opt.value=v; dl.appendChild(opt); }); }})();
}

// update persistAndRefresh to safely reference renderers
function persistAndRefresh(opts){
  saveState();
  if (opts && opts.setup) {
    if (typeof window !== 'undefined' && typeof window.renderSetup === 'function') window.renderSetup();
    else if (typeof renderSetup === 'function') renderSetup();
  }
  if (opts && opts.manage) {
    if (typeof window !== 'undefined' && typeof window.renderManage === 'function') window.renderManage();
    else if (typeof renderManage === 'function') renderManage();
  }
  if (opts && opts.report) {
    if (typeof window !== 'undefined' && typeof window.renderReport === 'function') window.renderReport();
    else if (typeof renderReport === 'function') renderReport();
  }
  if (opts && opts.toast) showToast(opts.toast);
}

// ====== Toasts ======
var __toastRoot; var __lastToastAt = 0;
function ensureToastRoot(){
  if (!__toastRoot){
    __toastRoot = document.createElement('div');
    __toastRoot.id = 'toast-root';
    __toastRoot.setAttribute('aria-live','polite');
    document.body.appendChild(__toastRoot);
  }
  return __toastRoot;
}
function showToast(msg, type){
  var now = Date.now();
  if (now - __lastToastAt < 700 && type !== 'err') { __lastToastAt = now; return; }
  __lastToastAt = now;
  var root = ensureToastRoot();
  var t = document.createElement('div');
  t.className = 'toast ' + (type==='err' ? 'toast--err' : 'toast--ok');
  t.textContent = msg || 'Enregistré';
  root.appendChild(t);
  var ttl = type==='err' ? 2200 : 1400;
  setTimeout(function(){ t.classList.add('hide'); setTimeout(function(){ t.remove(); }, 200); }, ttl);
}

document.addEventListener('DOMContentLoaded',()=>{wireUI(); renderAll();});

// Prepare report and footer when printing from browser menu, and force light theme during print
try{
  if (typeof window !== 'undefined'){
  window.addEventListener('beforeprint', function(){ setActiveTab('report'); renderReport(); preparePrintFooter(); try{ window.__popThemeAfterPrint = pushLightTheme(); }catch(_){ } });
  window.addEventListener('afterprint', function(){ try{ if (window.__popThemeAfterPrint) { window.__popThemeAfterPrint(); window.__popThemeAfterPrint = null; } }catch(_){ } });
  }
}catch(_){ }
