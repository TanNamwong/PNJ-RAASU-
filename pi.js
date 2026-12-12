'use strict';
/* PNJ RAASU – โมดูลประเมิน PI / Phlebitis (หน้าแรก)
   เก็บข้อมูลในเครื่อง (IndexedDB แยกเป็นรายเดือน) ใช้ออฟไลน์ได้ ไม่ส่งข้อมูลออกนอกเครื่อง */
const PI = (() => {
  const DRAFT = 'pnj_pi_draft_v1', HAS = 'pnj_pi_has';
  const TIMES = [2, 6, 10, 14, 18, 22];
  const MN = ['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
  const LV = { h: ['gr.1','gr.2','gr.3','gr.4'] };
  const PI_TYPES = ['PI','MDRPI','MMPI','MARSI','IAD'];
  const PI_GRADE = { PI: ['Stage 1','Stage 2','Stage 3','Stage 4','Unstageable','DTPI'], MDRPI: ['Stage 1','Stage 2','Stage 3','Stage 4','Unstageable','DTPI'], IAD: ['Cat 1','Cat 2'] };
  const LR = n => [n + 'ซ้าย', n + 'ขวา'], OTHER = 'อื่นๆ (พิมพ์เอง)';
  const KL = { 'ครั้งแรก': 'เกิดใหม่ครั้งแรก', 'ตำแหน่งใหม่': 'เกิดใหม่ตำแหน่งอื่น', 'เกิดซ้ำ': 'เกิดซ้ำที่เดิมหลังหายแล้ว', 'ตำแหน่งเดิม': 'รายการเดิม ติดตามอาการ' };
  const LC = {
    p: ['ท้ายทอย', ...LR('ใบหู'), 'จมูก', 'ปาก/ริมฝีปาก', ...LR('สะบัก'), 'หลัง', 'ก้นกบ/กระเบนเหน็บ', ...LR('แก้มก้น'), ...LR('ปุ่มกระดูกสะโพก'), ...LR('ปุ่มกระดูกรองนั่ง'), 'ฝีเย็บ', ...LR('ข้อศอก'), ...LR('ข้อมือ'), ...LR('ส้นเท้า'), ...LR('ตาตุ่ม'), OTHER],
    h: [...LR('หลังมือ'), ...LR('ข้อมือ'), ...LR('แขนท่อนล่าง'), ...LR('ข้อพับแขน'), ...LR('ต้นแขน'), ...LR('หลังเท้า'), OTHER]
  };
  const REF_PI = [['Stage 1','#fbd9b0','ผิวแดง กดแล้วไม่จางหาย ผิวยังไม่ถลอก'],['Stage 2','#f5b36b','ผิวหนังถลอก/พุพอง สูญเสียผิวบางส่วน'],['Stage 3','#e8872a','สูญเสียผิวทั้งชั้น เห็นไขมันใต้ผิว'],['Stage 4','#8f3d05','ลึกถึงกล้ามเนื้อ/กระดูก/เอ็น']];
  const REF_PH = [['Gr 0','#cfd8dc','ไม่มีอาการ'],['Gr 1','#bbdcf7','แดงบริเวณที่แทงเข็ม มี/ไม่มีปวด'],['Gr 2','#7fb8ee','ปวด แดง และ/หรือบวม'],['Gr 3','#3d86d6','ปวด แดง บวม คลำได้เป็นลำ/เป็นแนว'],['Gr 4','#1a4f9c','คลำได้เป็นลำยาว >1 นิ้ว มีหนอง']];
  const CAUSES = ['Labetalol', 'Potassium chloride (KCl)', 'Amiodarone (Cordarone)', 'Nicardipine', 'Omeprazole', 'สารทึบรังสี'];
  const TREAT = {
    p: ['Cavilon No-Rinse Skin Cleanser', '3M Cavilon Durable Barrier Cream', 'Esenta Skin Barrier Spray', 'Stomahesive Powder', '3M Cavilon ADV Skin', 'Calmoseptine Ointment', 'ทำแผล'],
    h: ['ถอดสายและเปลี่ยนตำแหน่ง', 'ประคบเย็น', 'ทายา Reparil Gel']
  };
  // สรุปการรักษาเป็นข้อความเดียวเก็บใน k+'R' (กำหนดเอง ใช้ข้อความที่พิมพ์แทน)
  const treatText = (p, k) => (p[k + 'Rl'] || []).map(v => v === 'กำหนดเอง' ? (p[k + 'Rc'] || '').trim() : v).filter(Boolean).join(', ');
  const KINDS = ['ครั้งแรก', 'ตำแหน่งใหม่', 'เกิดซ้ำ', 'ตำแหน่งเดิม'];
  const FIELDS = ['pa','pad','pk','ptm','ps','psd','ha','had','hk','htm','hs','hsd','pat','pnw','pst','hat','hnw','hst','hac','hsc','paR','psR','haR','hsR'];

  const q = s => document.querySelector(s);
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = m => { try { toast(m); } catch (e) {} };
  const p2 = n => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
  const monthOf = d => d.slice(0, 7);
  const blank = () => ({ hn: '', pa: '', pad: '', paL: '', paP: '', paT: '', pk: 'แรกรับ', ptm: '', ps: '', psd: '', psL: '', psP: '', psT: '', ha: '', had: '', haL: '', haP: '', hk: 'แรกรับ', htm: '', paRl: [], paRc: '', paR: '', psRl: [], psRc: '', psR: '', haRl: [], haRc: '', haR: '', hsRl: [], hsRc: '', hsR: '', hacS: '', hac: '', hscS: '', hsc: '', pat: '', pnw: '', pst: '', hat: '', hnw: '', hst: '', hs: '', hsd: '', hsL: '', hsP: '' });
  const HM = /^([01]\d|2[0-3]):[0-5]\d$/;
  const nowHM = () => { const d = new Date(); return p2(d.getHours()) + ':' + p2(d.getMinutes()); };
  const normTime = v => { const n = Number(v); if (TIMES.includes(n)) return n; return HM.test(String(v)) ? String(v) : null; };
  const mins = t => { t = String(t); return t.includes(':') ? +t.slice(0, 2) * 60 + +t.slice(3, 5) : +t * 60; };

  /* ---------- ที่เก็บข้อมูล ---------- */
  const KV = {
    db: null, ready: null,
    open() {
      if (this.ready) return this.ready;
      return this.ready = new Promise(res => {
        try {
          const r = indexedDB.open('pnj_pi', 1);
          r.onupgradeneeded = () => r.result.createObjectStore('kv');
          r.onsuccess = () => { this.db = r.result; res(); };
          r.onerror = () => res(); r.onblocked = () => res();
        } catch (e) { res(); }
      });
    },
    async get(k) {
      await this.open();
      return new Promise(res => {
        if (!this.db) { try { res(JSON.parse(localStorage.getItem('pnj_pi:' + k))); } catch (e) { res(null); } return; }
        try { const r = this.db.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => res(r.result === undefined ? null : r.result); r.onerror = () => res(null); } catch (e) { res(null); }
      });
    },
    async set(k, v) {
      await this.open();
      return new Promise(res => {
        if (!this.db) { try { localStorage.setItem('pnj_pi:' + k, JSON.stringify(v)); } catch (e) { say('บันทึกลงเครื่องไม่สำเร็จ'); } res(); return; }
        try { const t = this.db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => res(); t.onerror = () => { say('บันทึกลงเครื่องไม่สำเร็จ'); res(); }; } catch (e) { res(); }
      });
    },
    async keys() {
      await this.open();
      return new Promise(res => {
        if (!this.db) { const o = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('pnj_pi:')) o.push(k.slice(7)); } } catch (e) {} res(o); return; }
        try { const r = this.db.transaction('kv').objectStore('kv').getAllKeys(); r.onsuccess = () => res(r.result || []); r.onerror = () => res([]); } catch (e) { res([]); }
      });
    }
  };

  /* ---------- ข้อมูลฟอร์ม (ร่าง) ---------- */
  let S, IMG = {}, sub = 'form', RTOK = 0, repMonth = '', anaRange = 1;
  (function loadDraft() {
    try {
      const r = JSON.parse(localStorage.getItem(DRAFT));
      if (r && Array.isArray(r.p) && r.p.length >= 6) { r.p = r.p.map(p => Object.assign(blank(), p)); S = r; }
    } catch (e) {}
    if (!S) S = { date: today(), time: '', p: Array.from({ length: 6 }, blank) };
    if (!S.date || (!S.time && !S.p.some(p => p.hn))) S.date = today();
  })();
  const saveDraft = () => { try { localStorage.setItem(DRAFT, JSON.stringify(S)); } catch (e) {} };
  KV.get('img').then(v => { if (v && typeof v === 'object') { IMG = v; if (sub === 'ref') drawBody(); } });

  /* ---------- รายการที่บันทึก (แยกเก็บรายเดือน) ---------- */
  const loadMonth = async m => (await KV.get('h:' + m)) || [];
  async function saveRecords(recs) {
    const by = {};
    recs.forEach(r => (by[monthOf(r.date)] = by[monthOf(r.date)] || []).push(r));
    for (const m in by) {
      const arr = await loadMonth(m);
      by[m].forEach(r => { const k = arr.findIndex(x => x.id === r.id); k >= 0 ? arr[k] = r : arr.push(r); });
      await KV.set('h:' + m, arr);
    }
    try { localStorage.setItem(HAS, '1'); } catch (e) {}
  }
  function cleanRec(r) {
    const date = String(r.date || ''), hn = String(r.hn || '').trim().slice(0, 30), time = normTime(r.time);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !hn || time === null) return null;
    const n = +r.n > 1 ? +r.n : 1, o = { id: date + '|' + time + '|' + hn + (n > 1 ? '|' + n : ''), date, time, hn, n };
    FIELDS.forEach(k => o[k] = String(r[k] || '').slice(0, /R$/.test(k) ? 300 : 80));
    ['ptm', 'htm', 'pat', 'hat', 'pst', 'hst'].forEach(k => { if (!HM.test(o[k])) o[k] = ''; });
    ['pnw', 'hnw'].forEach(k => { if (o[k] !== 'เพิ่มใหม่' && !KINDS.includes(o[k])) o[k] = ''; });
    ['pk', 'hk'].forEach(k => { if (o[k] !== 'เพิ่มใหม่') o[k] = 'แรกรับ'; });
    return o;
  }
  const cleanDen = d => { const o = {}; ['pd', 'lines', 'cd'].forEach(k => { const v = Math.floor(+(d && d[k])); if (v > 0) o[k] = v; }); return o; };
  const allRows = async () => (await Promise.all((await KV.keys()).filter(k => String(k).startsWith('h:')).map(k => KV.get(k)))).flat().filter(Boolean);
  // ตัวหารรวมหลายเดือน: ใช้ได้เมื่อกรอกครบทุกเดือนในช่วง
  async function analyzeMonths(ms, all) {
    const ds = await Promise.all(ms.map(m => KV.get('den:' + m))), den = {};
    ['pd', 'lines', 'cd'].forEach(k => { if (ds.every(d => d && d[k])) den[k] = ds.reduce((s, d) => s + d[k], 0); });
    return PIS.analyze(all.filter(r => ms.includes(monthOf(r.date))), all.filter(r => monthOf(r.date) < ms[0]), den);
  }
  async function exportObj() {
    const o = { v: 1, hist: {}, img: IMG };
    for (const k of await KV.keys()) if (/^(h|den):/.test(String(k))) o.hist[k] = await KV.get(k);
    return o;
  }
  async function importObj(o) {
    if (!o || typeof o !== 'object') return 0;
    let n = 0;
    const hist = o.hist && typeof o.hist === 'object' ? o.hist : {};
    for (const k in hist) {
      if (!/^h:\d{4}-\d{2}$/.test(k) || !Array.isArray(hist[k])) continue;
      const arr = (await KV.get(k)) || [];
      hist[k].forEach(r => { const c = r && cleanRec(r); if (!c) return; const i = arr.findIndex(x => x.id === c.id); i >= 0 ? arr[i] = c : arr.push(c); n++; });
      await KV.set(k, arr);
    }
    for (const k in hist) if (/^den:\d{4}-\d{2}$/.test(k)) await KV.set(k, cleanDen(hist[k]));
    if (o.img && typeof o.img === 'object') {
      ['pi', 'ph'].forEach(k => { if (typeof o.img[k] === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(o.img[k])) IMG[k] = o.img[k]; });
      await KV.set('img', IMG);
    }
    if (n) { try { localStorage.setItem(HAS, '1'); } catch (e) {} }
    return n;
  }

  /* ---------- สำรองอัตโนมัติ (ดาวน์โหลดไฟล์ลงเครื่อง) ---------- */
  const AUTO_KEY = 'pnj_pi_auto_v1';
  const autoCfg = () => { try { return Object.assign({ on: true, mode: 'daily', last: '' }, JSON.parse(localStorage.getItem(AUTO_KEY) || '{}')); } catch (e) { return { on: true, mode: 'daily', last: '' }; } };
  const setAuto = c => { try { localStorage.setItem(AUTO_KEY, JSON.stringify(c)); } catch (e) {} };
  async function autoBackup() {
    const c = autoCfg(); if (!c.on) return false;
    const t = today();
    const due = c.mode === 'every' ? true : c.mode === 'week' ? (!c.last || (Date.parse(t) - Date.parse(c.last)) >= 7 * 864e5) : c.last !== t;
    if (!due) return false;
    try { const how = await exportData(true); c.last = t; setAuto(c); return how; } catch (e) { return false; }
  }
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}

  /* ---------- โฟลเดอร์สำรองเฉพาะ (File System Access API: Chrome/Edge บน Android และคอมพิวเตอร์) ---------- */
  const FOLDER_NAME = 'PNJ-RAASU-Backup', KEEP = 30;
  let FOLDER = null;
  KV.get('dirMeta').then(m => { if (m && m.label) FOLDER = m; });
  const canFolder = () => { try { return 'showDirectoryPicker' in window && window.top === window && !!KV.db; } catch (e) { return false; } };
  async function pickFolder() {
    if (!canFolder()) return say('เครื่อง/เบราว์เซอร์นี้ไม่รองรับการเลือกโฟลเดอร์');
    let parent;
    try { parent = await window.showDirectoryPicker({ id: 'pnj-backup', mode: 'readwrite', startIn: 'documents' }); }
    catch (e) { if (e && e.name !== 'AbortError') say('เลือกโฟลเดอร์นี้ไม่ได้ ลองสร้าง/เลือกโฟลเดอร์อื่น (ไม่ใช่ Downloads)'); return; }
    try {
      const sub = await parent.getDirectoryHandle(FOLDER_NAME, { create: true });
      await KV.set('dir', sub); FOLDER = { label: parent.name + '/' + FOLDER_NAME }; await KV.set('dirMeta', FOLDER);
      const how = await exportData(true);
      say(how === 'folder' ? 'สร้างโฟลเดอร์แล้ว และสำรองไฟล์แรกเรียบร้อย ✓' : 'ตั้งโฟลเดอร์แล้ว (แต่เขียนไฟล์ไม่สำเร็จ ใช้ดาวน์โหลดแทน)');
    } catch (e) { say('สร้างโฟลเดอร์ไม่สำเร็จ ลองเลือกที่อื่น'); }
    drawBody();
  }
  async function clearFolder() { await KV.set('dir', null); await KV.set('dirMeta', null); FOLDER = null; say('เลิกใช้โฟลเดอร์แล้ว จะดาวน์โหลดไปที่ Downloads'); drawBody(); }
  async function writeBackup(name, text) {
    if (!FOLDER) return false;
    const h = await KV.get('dir'); if (!h || !h.getFileHandle) return false;
    let perm = h.queryPermission ? await h.queryPermission({ mode: 'readwrite' }) : 'granted';
    if (perm !== 'granted' && h.requestPermission) perm = await h.requestPermission({ mode: 'readwrite' });
    if (perm !== 'granted') return false;
    const fh = await h.getFileHandle(name, { create: true });
    const w = await fh.createWritable(); await w.write(text); await w.close();
    try {   // เก็บไฟล์สำรองล่าสุด KEEP ไฟล์ (ลบเฉพาะไฟล์ชื่อแบบเดียวกันในโฟลเดอร์นี้)
      const names = [];
      for await (const [n, e] of h.entries()) if (e.kind === 'file' && /^pnj-raasu-backup-\d{4}-\d{2}-\d{2}\.json$/.test(n)) names.push(n);
      names.sort().slice(0, Math.max(0, names.length - KEEP)).forEach(n => h.removeEntry(n).catch(() => {}));
    } catch (e) {}
    return true;
  }

  /* ---------- หน้าจอ ---------- */
  // ประกอบข้อความ ประเภท/เกรด/ตำแหน่ง ของแผลกดทับ เช่น PI2/ก้นกบ , IAD Cat 1/ก้น , MDRPI/ใบหู
  const locOf = (p, k) => (p[k + 'P'] || '').startsWith('อื่นๆ') ? (p[k + 'O'] || '').trim() : (p[k + 'P'] || '');
  const compose = (p, k) => k[0] === 'p' ? composeP(p, k) : [p[k + 'L'], locOf(p, k)].filter(Boolean).join('/');
  // ข้อที่ต้องเลือกให้ครบเมื่อ "พบ"
  function lacking(p) {
    const out = [];
    ['pa', 'ps', 'ha', 'hs'].forEach(k => {
      if (p[k] !== 'มี') return; const g = k[0], m = [];
      if (k[1] === 's' && !KINDS.includes(p[g + 'nw'])) m.push('สถานะ');
      if ((g === 'h' || PI_GRADE[p[k + 'T'] || 'PI']) && !p[k + 'L']) m.push(g === 'p' ? 'ระยะ' : 'Grade');
      if (!locOf(p, k)) m.push('ตำแหน่ง');
      if (m.length) out.push({ k, miss: m, text: NAME[k] + ' ยังไม่ได้เลือก: ' + m.join(', ') });
    });
    return out;
  }
  /* ---------- ระบบเตือนก่อนบันทึก: err = ห้ามบันทึก, warn = ให้ตรวจสอบ ---------- */
  const YN = ['pa', 'ps', 'ha', 'hs'];
  const NAME = { pa: 'PI/ผิวหนัง แรกรับ', ps: 'PI/ผิวหนัง ใน รพ.', ha: 'Phlebitis แรกรับ', hs: 'Phlebitis ใน รพ.' };
  const used = p => !p.empty && (p.hn.trim() || YN.some(k => p[k]));
  function check(p) {
    const err = [], warn = [];
    if (p.empty) return { err, warn };
    if (!used(p)) return { err: ['ยังไม่ได้ใส่ HN (ถ้าเตียงนี้ว่าง ให้กด “ไม่มีผู้ป่วย”)'], warn };
    if (!p.hn.trim()) err.push('ยังไม่ได้ใส่ HN');
    lacking(p).forEach(m => err.push(m.text));
    const none = YN.filter(k => !p[k]);
    if (none.length) warn.push('ยังไม่ได้เลือก พบ/ไม่พบ: ' + none.map(k => NAME[k]).join(', '));
    YN.filter(k => p[k] === 'มี').forEach(k => {
      const m = [];
      if (k[0] === 'h' && !p[k + 'c']) m.push('ยา/สารที่ให้');
      if (!(p[k + 'Rl'] || []).length) m.push('การดูแลรักษา');
      if ((k[1] === 'a' || p[k[0] + 'nw']) && !p[k[0] + k[1] + 't']) m.push('เวลาที่พบ');
      if (m.length) warn.push(NAME[k] + ' ยังไม่ระบุ: ' + m.join(', '));
    });
    ['p', 'h'].forEach(g => { if (p[g + 'a'] === 'มี' && p[g + 's'] === 'มี' && locOf(p, g + 'a') && locOf(p, g + 'a') === locOf(p, g + 's')) warn.push('ตำแหน่งแรกรับและใน รพ. ซ้ำกัน ตรวจว่าเป็นแผลเดียวกันหรือไม่'); });
    return { err, warn };
  }
  function checkTop() {
    const err = [];
    if (!S.date) err.push('ยังไม่ได้เลือกวันที่ประเมิน'); else if (S.date > today()) err.push('วันที่ประเมินเป็นวันในอนาคต');
    if (!S.time) err.push('ยังไม่ได้เลือกเวลาที่ประเมิน');
    if (S.p.every(p => p.empty)) err.push('เลือกไม่มีผู้ป่วยทุกเตียง ไม่มีข้อมูลให้บันทึก');
    return err;
  }
  const list = (err, warn) => (err.length ? `<div class="pi-al e"><b>⛔ ต้องแก้ก่อนบันทึก</b><ul>${err.map(m => `<li>${E(m)}</li>`).join('')}</ul></div>` : '') + (warn.length ? `<div class="pi-al w"><b>⚠️ ควรตรวจสอบ</b><ul>${warn.map(m => `<li>${E(m)}</li>`).join('')}</ul></div>` : '');
  function paint() {
    document.querySelectorAll('.pi-bad').forEach(x => x.classList.remove('pi-bad'));
    S.p.forEach((p, i) => {
      const box = q('#piW' + i); if (!box) return;
      const c = check(p); box.innerHTML = list(c.err, c.warn);
      if (p.empty) return;
      const bad = sel => { const x = q(sel); if (x) x.classList.add('pi-bad'); };
      if (!p.hn.trim()) bad(`[data-pi="hn"][data-i="${i}"]`);
      lacking(p).forEach(({ k, miss }) => miss.forEach(m => bad(m === 'สถานะ' ? `[data-pi="kind"][data-i="${i}"][data-k="${k}"]` : `[data-pi="sel"][data-i="${i}"][data-k="${k}"][data-w="${m === 'ตำแหน่ง' ? 'P' : 'L'}"]`)));
    });
  }
  // กล่องยืนยันในหน้า (ไม่ใช้ confirm() ซึ่งบางตัวแสดงผลบล็อก)
  function ask(warn) {
    return new Promise(res => {
      const o = document.createElement('div'); o.className = 'pi-ask';
      o.innerHTML = `<div class="pi-card">${list([], warn)}<button type="button" class="btn" data-a="0">กลับไปแก้ไข</button><button type="button" class="btn alt" data-a="1">ยืนยันบันทึก</button></div>`;
      o.onclick = e => { const a = e.target.dataset.a; if (a === undefined) return; o.remove(); res(a === '1'); };
      document.body.appendChild(o);
    });
  }
  function composeP(p, k) {
    const T = p[k + 'T'] || 'PI', L = p[k + 'L'] || '', P = locOf(p, k);
    let tg = T;
    if (T === 'PI' && L) tg = /^Stage \d$/.test(L) ? 'PI' + L.slice(6) : 'PI ' + L;
    else if ((T === 'IAD' || T === 'MDRPI') && L) tg = T + ' ' + L;
    return [tg, P].filter(Boolean).join('/');
  }
  function ynRow(i, k, label) {
    const p = S.p[i], t = k[0] === 'p' ? 'p' : 'h', dk = k + 'd';
    const b = (v, c) => `<button type="button" class="${c}${p[k] === v ? ' on' : ''}" data-pi="yn" data-i="${i}" data-k="${k}" data-v="${v}">${v === 'มี' ? 'พบ' : 'ไม่พบ'}</button>`;
    const first = k === 'pa' || k === 'ha', nw = t + 'nw', tk = first ? t + 'at' : t + 'st';
    const kb = v => `<button type="button" class="${p[nw] === v ? 'on' : ''}" data-pi="kind" data-i="${i}" data-k="${k}" data-v="${v}">${KL[v]}</button>`;
    let h = `<div class="pi-yn wrap"><span class="pi-lh"><span class="pi-yl">${label}</span></span><span class="pi-seg">${b('ไม่มี', 'no')}${b('มี', 'yes')}</span></div>`;
    if (!first && p[k] === 'มี') h += `<div class="pi-kind pi-kinds">${KINDS.map(kb).join('')}</div>`;
    if (p[k] === 'มี' && (first || KINDS.includes(p[nw]))) h += `<div class="pi-kt"><span>เวลาที่พบ</span><input type="time" class="pi-in" data-pi="ktime" data-i="${i}" data-k="${tk}" value="${E(p[tk])}"></div>`;
    if (p[k] === 'มี') {
      const sel = (w, opts, val, ph, st) => `<select class="pi-in" data-pi="sel" data-i="${i}" data-k="${k}" data-w="${w}"${st ? ` style="${st}"` : ''}><option value="">${ph}</option>${opts.map(o => `<option value="${o}"${o === val ? ' selected' : ''}>${o.replace('gr.', 'Grade ')}</option>`).join('')}</select>`;
      const T = p[k + 'T'] || 'PI', grades = t === 'p' ? PI_GRADE[T] : LV.h;
      const tb = v => `<button type="button" class="${T === v ? 'on' : ''}" data-pi="ptype" data-i="${i}" data-k="${k}" data-v="${v}">${v}</button>`;
      if (t === 'p') h += `<div class="pi-lb" style="margin-top:8px">แผลกดทับ</div><div class="pi-types">${PI_TYPES.slice(0, 3).map(tb).join('')}</div><div class="pi-lb" style="margin-top:8px">การบาดเจ็บอื่นของผิวหนัง (ไม่ใช่แผลกดทับ)</div><div class="pi-types">${PI_TYPES.slice(3).map(tb).join('')}</div>`;
      if (t === 'h') {
        const cs = p[k + 'cS'] !== undefined ? p[k + 'cS'] : '', ck = k + 'c';
        h += `<div class="pi-lb" style="margin-top:8px">ยา/สารที่ให้ทางตำแหน่งนี้</div><div class="pi-types pi-cause">${CAUSES.concat('กำหนดเอง').map(v => `<button type="button" class="${cs === v ? 'on' : ''}" data-pi="cause" data-i="${i}" data-k="${k}" data-v="${v}">${v}</button>`).join('')}</div>`;
        if (cs === 'กำหนดเอง') h += `<input type="text" class="pi-in" style="margin-top:8px" data-pi="det" data-i="${i}" data-k="${ck}" placeholder="ระบุสาเหตุ" maxlength="60" value="${E(p[ck])}">`;
      }
      h += `<div class="pi-det">${grades ? sel('L', grades, p[k + 'L'], t === 'p' ? (T === 'IAD' ? 'Category' : 'ระยะ (Stage)') : 'Grade') : ''}${sel('P', LC[t], p[k + 'P'], 'ตำแหน่ง', grades ? '' : 'grid-column:1/-1')}
        ${(p[k + 'P'] || '').startsWith('อื่นๆ') ? `<input type="text" class="pi-in" data-pi="oth" data-i="${i}" data-k="${k}" placeholder="ระบุตำแหน่ง" maxlength="40" value="${E(p[k + 'O'])}">` : ''}</div>`;
      const rl = p[k + 'Rl'] || [];
      h += `<div class="pi-lb" style="margin-top:8px">การดูแลรักษาที่ให้ <small>เลือกได้หลายข้อ</small></div><div class="pi-types pi-treat">${TREAT[t].concat('กำหนดเอง').map(v => `<button type="button" class="${rl.includes(v) ? 'on' : ''}" data-pi="treat" data-i="${i}" data-k="${k}" data-v="${v}">${v}</button>`).join('')}</div>`;
      if (rl.includes('กำหนดเอง')) h += `<input type="text" class="pi-in" style="margin-top:8px" data-pi="rc" data-i="${i}" data-k="${k}" placeholder="ระบุการรักษา" maxlength="80" value="${E(p[k + 'Rc'])}">`;
    }
    return h;
  }
  // ดูภาพเต็มจอ: พอดีจอก่อน แล้วบีบนิ้ว/ล้อเมาส์/แตะสองครั้งเพื่อซูม ลากเพื่อเลื่อน
  function viewImg(k) {
    const src = IMG[k] || 'ref-' + k + '.jpg';
    const o = document.createElement('div'); o.className = 'pi-ov';
    o.innerHTML = `<button type="button" class="pi-ov-x" aria-label="ปิด">✕</button><div class="pi-ov-h">บีบนิ้วเพื่อซูม • ลากเพื่อเลื่อน • แตะสองครั้งเพื่อขยาย</div><div class="pi-ov-st"><img src="${src}" alt="" draggable="false"></div>`;
    o.querySelector('.pi-ov-x').onclick = () => o.remove();
    document.body.appendChild(o);
    const st = o.querySelector('.pi-ov-st'), im = st.querySelector('img');
    let s = 1, tx = 0, ty = 0; const ps = new Map(); let last = null, tap = 0, tapX = 0, tapY = 0, moved = 0;
    const clamp = () => {
      s = Math.min(6, Math.max(1, s));
      const W = st.clientWidth, H = st.clientHeight, w = im.clientWidth * s, h = im.clientHeight * s;
      const mx = Math.max(0, (w - W) / 2), my = Math.max(0, (h - H) / 2);
      tx = Math.min(mx, Math.max(-mx, tx)); ty = Math.min(my, Math.max(-my, ty));
      if (s === 1) { tx = 0; ty = 0; }
      im.style.transform = `translate(${tx}px,${ty}px) scale(${s})`;
    };
    const zoomAt = (s2, mx, my) => { // mx,my: จุดกึ่งกลางการซูม (พิกัดเทียบกลาง stage)
      s2 = Math.min(6, Math.max(1, s2)); const f = s2 / s;
      tx = mx - (mx - tx) * f; ty = my - (my - ty) * f; s = s2; clamp();
    };
    const rel = e => { const r = st.getBoundingClientRect(); return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2]; };
    const mid = () => { const v = [...ps.values()]; return v.length === 2 ? [(v[0][0] + v[1][0]) / 2, (v[0][1] + v[1][1]) / 2, Math.hypot(v[0][0] - v[1][0], v[0][1] - v[1][1])] : [v[0][0], v[0][1], 0]; };
    st.addEventListener('pointerdown', e => { st.setPointerCapture(e.pointerId); ps.set(e.pointerId, rel(e)); last = mid(); moved = 0; });
    st.addEventListener('pointermove', e => {
      if (!ps.has(e.pointerId)) return; ps.set(e.pointerId, rel(e)); const m = mid();
      if (ps.size === 2 && last[2]) { zoomAt(s * m[2] / last[2], m[0], m[1]); tx += m[0] - last[0]; ty += m[1] - last[1]; clamp(); }
      else if (ps.size === 1) { tx += m[0] - last[0]; ty += m[1] - last[1]; clamp(); }
      moved += Math.abs(m[0] - last[0]) + Math.abs(m[1] - last[1]); last = m;
    });
    const up = e => {
      if (!ps.has(e.pointerId)) return;
      const wasOne = ps.size === 1; ps.delete(e.pointerId);
      if (wasOne && moved < 8) {
        const now = Date.now(), [x, y] = rel(e);
        if (now - tap < 320 && Math.hypot(x - tapX, y - tapY) < 30) { if (s > 1) { s = 1; clamp(); } else zoomAt(2.5, x, y); tap = 0; }
        else { tap = now; tapX = x; tapY = y; }
      }
      if (ps.size) last = mid();
    };
    st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
    st.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = rel(e); zoomAt(s * (e.deltaY < 0 ? 1.2 : 1 / 1.2), x, y); }, { passive: false });
    window.addEventListener('resize', clamp);
  }
  function formHTML() {
    const warn = (() => {
      let has = false; try { has = localStorage.getItem(HAS) === '1'; } catch (e) {}
      const lb = (typeof db !== 'undefined' && db.lastBackup) || 0;
      return has && Date.now() - lb > 30 * 864e5 ? `<div class="pi-warn pi-noprint">⚠️ ยังไม่ได้สำรองข้อมูลเกิน 30 วัน — ไปที่แท็บ “รายงาน” แล้วกดสำรองข้อมูล</div>` : '';
    })();
    return warn + `<div class="pi-card"><div class="pi-lb">วันที่ประเมิน</div><input type="date" class="pi-in" data-pi="date" value="${E(S.date)}">
      <div class="pi-lb" style="margin-top:12px">เวลาที่ประเมิน (ใช้กับทุกคน)</div>
      <div class="pi-chips">${TIMES.map(t => `<button type="button" class="pi-chip${S.time === t ? ' on' : ''}" data-pi="time" data-t="${t}">${p2(t)}:00 น.</button>`).join('')}<button type="button" class="pi-chip${typeof S.time === 'string' && S.time ? ' on' : ''}" data-pi="ctimeon">✏️ กำหนดเอง</button></div>
      ${typeof S.time === 'string' && S.time ? `<div class="pi-kt"><span>เวลา</span><input type="time" class="pi-in" data-pi="ctime" value="${E(S.time)}"></div>` : ''}</div>`
      + S.p.map((p, i) => { const no = S.p.slice(0, i + 1).filter(x => !x.extra).length || 1; if (p.empty) return `<div class="pi-card pi-pt pi-c${(no - 1) % 6 + 1}"><div class="pi-pth"><span class="pi-n">${no}${p.extra ? '+' : ''}</span>
        <input type="text" class="pi-in" inputmode="numeric" data-pi="hn" data-i="${i}" placeholder="HN ผู้ป่วย" value="${E(p.hn)}"${p.empty ? ' disabled' : ''}></div>${p.extra ? '' : `<button type="button" class="btn alt pi-empty" data-pi="empty" data-i="${i}" aria-pressed="${!!p.empty}">${p.empty ? '✓ เตียงว่าง ไม่มีผู้ป่วย (กดเพื่อยกเลิก)' : '🛏️ ไม่มีผู้ป่วย'}</button>`}</div>`; return `<div class="pi-card pi-pt pi-c${(no - 1) % 6 + 1}"><div class="pi-pth"><span class="pi-n">${no}${p.extra ? '+' : ''}</span>
        <input type="text" class="pi-in" inputmode="numeric" data-pi="hn" data-i="${i}" placeholder="HN ผู้ป่วย" value="${E(p.hn)}"${p.empty ? ' disabled' : ''}></div>${p.extra ? '' : `<button type="button" class="btn alt pi-empty" data-pi="empty" data-i="${i}" aria-pressed="${!!p.empty}">${p.empty ? '✓ เตียงว่าง ไม่มีผู้ป่วย (กดเพื่อยกเลิก)' : '🛏️ ไม่มีผู้ป่วย'}</button>`}
        <div class="pi-g pi-gp"><div class="pi-gt"><span>🛏️ แผลกดทับ / ผิวหนัง</span><button type="button" class="pi-view" data-pi="view" data-k="pi">🖼️ ดูภาพ</button></div>${ynRow(i, 'pa', 'พบตั้งแต่แรกรับ')}${ynRow(i, 'ps', 'เกิดใน รพ.')}</div>
        <div class="pi-g pi-gh"><div class="pi-gt"><span>💉 Phlebitis</span><button type="button" class="pi-view" data-pi="view" data-k="ph">🖼️ ดูภาพ</button></div>${ynRow(i, 'ha', 'พบตั้งแต่แรกรับ')}${ynRow(i, 'hs', 'เกิดใน รพ.')}</div><button type="button" class="btn alt" data-pi="${p.extra ? 'rmcard' : 'addcard'}" data-i="${i}">${p.extra ? 'ลบแผล/ตำแหน่งที่เพิ่ม' : '+ เพิ่มแผล/ตำแหน่งของ HN นี้'}</button><div id="piW${i}" aria-live="polite"></div></div>`; }).join('')
      + `<div id="piTop" aria-live="assertive"></div><button class="btn" data-pi="save">💾 บันทึกข้อมูล</button><button class="btn alt" data-pi="reset">ล้างฟอร์ม (เริ่มชุดใหม่)</button>`;
  }
  function repHTML() {
    return `<div class="pi-card"><div class="pi-noprint"><div class="pi-lb">เลือกเดือน</div><input type="month" class="pi-in" id="piMonth" data-pi="month" value="${E(repMonth || monthOf(S.date))}"></div>
      <div class="pi-noprint" id="piDen"></div><h2 class="pi-ptitle" id="piPT"></h2><div class="pi-stat" id="piStat"></div><div id="piSum"></div><div class="pi-tw" id="piTable"></div>
      <button class="btn pi-noprint" data-pi="print" style="margin-top:12px">🖨️ ส่งออกเป็น PDF</button>
      <p class="hint pi-noprint">กดแล้วเลือก “บันทึกเป็น PDF” ในหน้าต่างพิมพ์ของเครื่อง</p></div>
      ${autoHTML()}`;
  }
  function autoHTML() {
    const c = autoCfg(), lb = (typeof db !== 'undefined' && db.lastBackup) || 0;
    const opt = (v, l) => `<option value="${v}"${c.mode === v ? ' selected' : ''}>${l}</option>`;
    return `<div class="pi-card pi-noprint"><b>🔁 สำรองข้อมูลอัตโนมัติ</b>
      <label class="pi-sw"><input type="checkbox" data-pi="autoon"${c.on ? ' checked' : ''}><span>สำรองลงเครื่องอัตโนมัติ เมื่อกด “บันทึกข้อมูล”</span></label>
      <div class="pi-lb" style="margin-top:10px">ความถี่</div>
      <select class="pi-in" data-pi="automode">${opt('daily', 'วันละครั้ง (แนะนำ)')}${opt('week', 'สัปดาห์ละครั้ง')}${opt('every', 'ทุกครั้งที่บันทึก')}</select>
      <p class="hint">ไฟล์ <b>pnj-raasu-backup-วันที่.json</b> (รวมข้อมูล PI/Phlebitis และเมนู) ควรคัดลอกไปเก็บที่อื่นเป็นระยะ เช่น Google Drive</p>
      ${FOLDER ? `<p class="hint">📁 ที่เก็บไฟล์สำรอง: <b>${E(FOLDER.label)}</b><br>ไฟล์ของวันเดียวกันจะเขียนทับกัน และเก็บไว้ล่าสุด ${KEEP} ไฟล์</p>` : '<p class="hint">📁 ยังไม่ได้เลือกโฟลเดอร์ — ตอนนี้ไฟล์จะดาวน์โหลดไปที่ <b>Downloads</b></p>'}
      ${canFolder() ? `<button class="btn alt" data-pi="pickdir">📁 ${FOLDER ? 'เปลี่ยน' : 'เลือก'}ที่เก็บไฟล์สำรอง</button>${FOLDER ? '<button class="btn alt" data-pi="cleardir">เลิกใช้โฟลเดอร์ (กลับไปดาวน์โหลด)</button>' : ''}
      <p class="hint">กดแล้วเลือกที่เก็บ (เช่น Documents) แอพจะสร้างโฟลเดอร์ <b>${FOLDER_NAME}</b> ให้เอง แล้วสำรองลงโฟลเดอร์นี้อัตโนมัติ (Android อาจไม่ให้เลือก Downloads โดยตรง)</p>` : '<p class="hint">เครื่อง/เบราว์เซอร์นี้ไม่รองรับการเลือกโฟลเดอร์ (เช่น iPhone/iPad) จึงใช้การดาวน์โหลดแทน</p>'}
      <p class="hint">สำรองล่าสุด: ${lb ? new Date(lb).toLocaleString('th-TH') : 'ยังไม่เคย'}</p>
      <button class="btn alt" data-pi="backup">⬇️ สำรองตอนนี้</button>
      <p class="hint">กู้คืน: ปุ่ม ⚙️ มุมขวาบน › นำเข้าไฟล์สำรอง</p></div>`;
  }
  function refBox(arr, round) {
    return arr.map((a, ix) => `<div><svg viewBox="0 0 100 56"><rect width="100" height="56" rx="8" fill="#f1e4d6"/>${round
      ? `<circle cx="50" cy="28" r="${10 + ix * 4}" fill="${a[1]}"/>`
      : `<rect x="8" y="22" width="84" height="12" rx="6" fill="#d9b8a0"/><rect x="20" y="20" width="${14 + ix * 14}" height="16" rx="6" fill="${a[1]}"/>`}</svg><b style="color:var(--${round ? 'pi' : 'ph'})">${a[0]}</b>${a[2]}</div>`).join('');
  }
  function refHTML() {
    const up = (k, t) => { const c = k === 'pi' ? 'pi' : 'ph'; return `<div class="pi-card" style="border-left:6px solid var(--${c})"><b style="color:var(--${c})">${t}</b>
      <img class="pi-up" src="${IMG[k] || 'ref-' + k + '.jpg'}" alt="${t}"><div class="pi-lb" style="margin-top:8px">${IMG[k] ? 'เปลี่ยนรูป' : 'รูปมาตรฐานของแอพ — อัปโหลดรูปของหน่วยงานเพื่อเปลี่ยนได้'}</div>
      <input type="file" accept="image/*" data-pi="file" data-k="${k}">${IMG[k] ? `<button class="btn alt sm" style="margin-top:8px" data-pi="delimg" data-k="${k}">ลบรูป</button>` : ''}</div>`; };
    return up('pi', 'ภาพแผลกดทับ (PI)') + `<div class="pi-card" style="border-left:6px solid var(--pi)"><b style="color:var(--pi)">ประเภทแผลกดทับ</b><ul class="pi-defs"><li><b>PI</b> แผลกดทับ — เกรด Stage 1, 2, 3, 4, Unstageable, DTPI</li><li><b>MDRPI</b> แผลกดทับที่เกี่ยวข้องกับอุปกรณ์ทางการแพทย์</li><li><b>MMPI</b> แผลกดทับที่เยื่อบุผิว</li><li><b>MARSI</b> การบาดเจ็บของผิวหนังจากการใช้อุปกรณ์ยึดติดทางการแพทย์</li><li><b>IAD</b> ผิวหนังอักเสบจากการสัมผัสสิ่งขับถ่าย — Cat 1, Cat 2</li></ul></div>`
      + up('ph', 'ระดับ Phlebitis') + `<div class="pi-card" style="border-left:6px solid var(--ph)"><b style="color:var(--ph)">แผนภาพย่อ ระดับ Phlebitis</b><div class="pi-ref">${refBox(REF_PH, false)}</div></div>`;
  }
  const MS = ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
  const addM = (m, n) => { const [y, mm] = m.split('-').map(Number), d = new Date(y, mm - 1 + n, 1); return d.getFullYear() + '-' + p2(d.getMonth() + 1); };
  const mLabel = m => { const [y, mm] = m.split('-'); return MS[+mm - 1] + ' ' + String(+y + 543).slice(2); };
  function anaHTML() {
    const m = repMonth || monthOf(S.date), opt = (v, l) => `<option value="${v}"${anaRange === v ? ' selected' : ''}>${l}</option>`;
    return `<div class="pi-card"><div class="pi-noprint pi-ana-ctl"><div><div class="pi-lb">สิ้นสุดเดือน</div><input type="month" class="pi-in" id="piAMonth" data-pi="amonth" value="${E(m)}"></div>
      <div><div class="pi-lb">ช่วงวิเคราะห์</div><select class="pi-in" id="piARange" data-pi="arange">${opt(1, '1 เดือน')}${opt(3, '3 เดือน')}${opt(6, '6 เดือน')}${opt(12, '12 เดือน')}</select></div></div>
      <h2 class="pi-ptitle" id="piAT"></h2><div id="piAna"><div class="empty" style="padding:24px 0">กำลังวิเคราะห์…</div></div>
      <button class="btn pi-noprint" data-pi="print" style="margin-top:12px">🖨️ ส่งออกเป็น PDF</button></div>`;
  }
  async function fillAna() {
    const inp = q('#piAMonth'); if (!inp) return;
    const m = inp.value || monthOf(S.date), n = anaRange, tok = ++RTOK; repMonth = m;
    const curM = Array.from({ length: n }, (_, i) => addM(m, i - n + 1)), prevM = Array.from({ length: n }, (_, i) => addM(m, i - 2 * n + 1));
    const all = await allRows();
    const cur = await analyzeMonths(curM, all), prev = await analyzeMonths(prevM, all); if (tok !== RTOK || !q('#piAna')) return;
    let byBucket, every, trendLabel, perMonth = null;
    if (n === 1) {
      const [y, mm] = m.split('-').map(Number), days = new Date(y, mm, 0).getDate();
      byBucket = Array.from({ length: days }, (_, i) => { const d = m + '-' + p2(i + 1), on = k => new Set(cur.items.filter(x => x.date === d && x.kind === k).map(x => x.hn)).size; return { l: String(i + 1), pi: on('pi'), ph: on('ph') }; });
      every = 5; trendLabel = 'รายวัน (จำนวนผู้ป่วยที่พบ)';
    } else {
      perMonth = await Promise.all(curM.map(async mo => ({ l: mLabel(mo), a: await analyzeMonths([mo], all) })));
      if (tok !== RTOK || !q('#piAna')) return;
      byBucket = perMonth.map(x => ({ l: x.l.split(' ')[0], pi: x.a.pi.pts, ph: x.a.ph.pts })); every = n > 6 ? 2 : 1; trendLabel = 'รายเดือน (จำนวนผู้ป่วยที่พบ)';
    }
    q('#piAT').textContent = 'วิเคราะห์สถิติ ' + (n === 1 ? 'เดือน' + MN[+m.split('-')[1] - 1] + ' ' + (+m.split('-')[0] + 543) : mLabel(curM[0]) + ' – ' + mLabel(m));
    q('#piAna').innerHTML = PIS.html(cur, prev, { byBucket, every, trendLabel, perMonth, prevLabel: n === 1 ? mLabel(prevM[0]) : mLabel(prevM[0]) + ' – ' + mLabel(prevM[n - 1]) });
  }
  const body = () => sub === 'ana' ? anaHTML() : sub === 'rep' ? repHTML() : sub === 'ref' ? refHTML() : formHTML();
  function drawBody() { const b = q('#piBody'); if (b) b.innerHTML = body(); paint(); if (sub === 'rep') fillReport(); else if (sub === 'ana') fillAna(); }

  function homeHTML() {
    const chip = (s, l) => `<button type="button" class="${sub === s ? 'on' : ''}" data-pi="sub" data-s="${s}">${l}</button>`;
    const chips = `<div class="cats pi-subs pi-noprint">${chip('form', '📝 บันทึก')}${chip('rep', '📊 รายงาน')}${chip('ana', '📈 วิเคราะห์')}</div>`;
    return `<section class="hello small pi-noprint"><div class="ht"><h2 class="pi-h2"><span class="gt">ประเมิน PI / Phlebitis</span></h2><p class="pi-sub"><b style="color:var(--pi)">แผลกดทับ</b> • <b style="color:var(--ph)">หลอดเลือดดำอักเสบ</b></p></div><div class="art"><img src="brain-nurse.svg" alt=""></div></section>${chips}<div id="piBody">${body()}</div>`;
  }
  function after() { paint(); if (sub === 'rep') fillReport(); else if (sub === 'ana') fillAna(); }

  async function fillReport() {
    const inp = q('#piMonth'); if (!inp) return;
    const m = inp.value || monthOf(S.date), tok = ++RTOK; repMonth = m;
    let rows = await loadMonth(m); if (tok !== RTOK || !q('#piTable')) return;
    const key = r => r.date + String(mins(r.time)).padStart(4, '0') + r.hn;
    rows = rows.slice().sort((a, b) => key(a).localeCompare(key(b)));
    const an = await analyzeMonths([m], await allRows()), dn = (await KV.get('den:' + m)) || {}; if (tok !== RTOK || !q('#piTable')) return;
    if (!q('#piDen').contains(document.activeElement) || q('#piDen').dataset.m !== m) q('#piDen').innerHTML = `<div class="pi-lb" style="margin-top:10px">ตัวหารของหอในเดือนนี้ (จากสถิติจริง นับผู้ป่วยทุกคน)</div>` + [['pd', 'วันนอนรวม (patient-days)'], ['lines', 'จำนวนสายสวนหลอดเลือดดำส่วนปลาย'], ['cd', 'จำนวนวันคาสายรวม (catheter-days)']].map(([k, l]) => `<input type="number" min="1" inputmode="numeric" class="pi-in" style="margin-top:6px" data-pi="den" data-k="${k}" data-m="${m}" placeholder="${l}" aria-label="${l}" value="${dn[k] || ''}">`).join('');
    q('#piDen').dataset.m = m;
    q('#piSum').innerHTML = rows.length ? PIS.summary(an) + PIS.REFS : '';
    const [y, mm] = m.split('-');
    q('#piPT').textContent = 'รายงานติดตามแผลกดทับและ Phlebitis เดือน' + (MN[+mm - 1] || '') + ' ' + (+y + 543);
    const hs = new Set(rows.map(r => r.hn)), pi = { size: an.pi.pts }, ph = { size: an.ph.pts };
    q('#piStat').innerHTML = `<span>บันทึก ${rows.length}</span><span>ผู้ป่วย ${hs.size} ราย</span><span class="sp">พบ PI ${pi.size} ราย</span><span class="sh">พบ Phlebitis ${ph.size} ราย</span>`;
    const cell = (v, d) => v === 'มี' ? '<b>พบ</b>' + (d ? ' (' + E(d) + ')' : '') : (v || '-');
    const tmS = tm => tm ? ' <span class="pi-tm">' + E(tm) + ' น.</span>' : '';
    const newS = (on, tm) => on ? ' <span class="pi-new">' + (on === true || on === 'เพิ่มใหม่' ? 'ใหม่' : E(KL[on] || on)) + (tm ? ' ' + E(tm) : '') + '</span>' : '';
    // แรกรับ: เวลาที่พบ (ข้อมูลเก่าที่เคยเลือก "เพิ่มใหม่" ที่แถวแรกรับ ยังแสดงเป็น ใหม่)
    const tr = r => r ? '<div class="pi-tr">รักษา: ' + E(r) + '</div>' : '';
    const cellA = (v, d, tm, kd, ktm, c, r) => v === 'มี' ? '<b>พบ</b>' + tmS(tm) + newS(kd === 'เพิ่มใหม่', ktm) + (d ? ' (' + E(d) + ')' : '') + cs(c) + tr(r) : (v || '-');
    const cs = c => c ? ' <span class="pi-cs">' + E(c) + '</span>' : '';
    const cellS = (v, d, nw, tm, c, r) => v === 'มี' ? '<b>พบ</b>' + newS(nw, tm) + (d ? ' (' + E(d) + ')' : '') + cs(c) + tr(r) : (v || '-');
    q('#piTable').innerHTML = rows.length ? `<table class="pi-t"><tr><th>วันที่</th><th>น.</th><th>HN</th><th class="tp">ผิวหนัง แรกรับ</th><th class="tp">ผิวหนัง ใน รพ.</th><th class="tq">Ph แรกรับ</th><th class="tq">Ph ใน รพ.</th><th class="pi-noprint"></th></tr>`
      + rows.map(r => `<tr><td>${r.date.split('-').reverse().join('/')}</td><td>${E(r.time)}</td><td>${E(r.hn)}</td><td class="cp">${cellA(r.pa, r.pad, r.pat, r.pk, r.ptm, '', r.paR)}</td><td class="cp">${cellS(r.ps, r.psd, r.pnw, r.pst, '', r.psR)}</td><td class="cq">${cellA(r.ha, r.had, r.hat, r.hk, r.htm, r.hac, r.haR)}</td><td class="cq">${cellS(r.hs, r.hsd, r.hnw, r.hst, r.hsc, r.hsR)}</td><td class="pi-noprint"><button class="pi-x" data-pi="del" data-id="${E(r.id)}" data-m="${m}">ลบ</button></td></tr>`).join('') + '</table>'
      : '<div class="empty" style="padding:24px 0">ยังไม่มีข้อมูลในเดือนนี้</div>';
  }

  /* ---------- เหตุการณ์ ---------- */
  document.addEventListener('click', async e => {
    const t = e.target.closest('[data-pi]'); if (!t) return;
    const a = t.dataset.pi, d = t.dataset;
    if (a === 'sub') { sub = d.s; render(); scrollTo(0, 0); }
    else if (a === 'empty') {
      const i = +d.i, p = S.p[i];
      if (p.empty) p.empty = false;
      else {
        if ((p.hn.trim() || YN.some(k => p[k])) && !confirm('ล้างข้อมูลในการ์ดนี้ และระบุว่าไม่มีผู้ป่วย?')) return;
        let n = 1; while (S.p[i + n] && S.p[i + n].extra) n++;
        S.p.splice(i, n, Object.assign(blank(), { empty: true }));
      }
      saveDraft(); drawBody();
    }
    else if (a === 'addcard') { const h = S.p[+d.i].hn.trim(); if (!h) return say('ใส่ HN ก่อน'); S.p.splice(+d.i + 1, 0, Object.assign(blank(), { hn: h, extra: true, pa: 'ไม่มี', ps: 'ไม่มี', ha: 'ไม่มี', hs: 'ไม่มี' })); saveDraft(); drawBody(); }
    else if (a === 'rmcard') { S.p.splice(+d.i, 1); saveDraft(); drawBody(); }
    else if (a === 'time') { S.time = S.time === +d.t ? '' : +d.t; saveDraft(); drawBody(); }
    else if (a === 'yn') {
      const p = S.p[+d.i], k = d.k; p[k] = p[k] === d.v ? '' : d.v;
      const g = k[0];
      if (p[k] !== 'มี') { p[k + 'Rl'] = []; p[k + 'Rc'] = ''; p[k + 'R'] = ''; if (g === 'h') { p[k + 'cS'] = ''; p[k + 'c'] = ''; } p[k + 'T'] = ''; p[k + 'd'] = ''; p[k + 'L'] = ''; p[k + 'P'] = ''; if (k === 'pa' || k === 'ha') p[g + 'at'] = ''; else { p[g + 'nw'] = ''; p[g + 'st'] = ''; } }
      if ((k === 'pa' || k === 'ps') && p[k] === 'มี' && !p[k + 'T']) { p[k + 'T'] = 'PI'; p[k + 'd'] = composeP(p, k); }
      saveDraft(); drawBody();
    }
    else if (a === 'ptype') {
      const p = S.p[+d.i], k = d.k; p[k + 'T'] = d.v;
      if (!(PI_GRADE[d.v] || []).includes(p[k + 'L'])) p[k + 'L'] = '';
      p[k + 'd'] = composeP(p, k); saveDraft(); drawBody();
    }
    else if (a === 'treat') {
      const p = S.p[+d.i], k = d.k, l = (p[k + 'Rl'] || []).slice(), x = l.indexOf(d.v);
      if (x >= 0) l.splice(x, 1); else l.push(d.v);
      p[k + 'Rl'] = l; if (!l.includes('กำหนดเอง')) p[k + 'Rc'] = ''; p[k + 'R'] = treatText(p, k); saveDraft(); drawBody();
    }
    else if (a === 'cause') {
      const p = S.p[+d.i], k = d.k;
      if (p[k + 'cS'] === d.v) { p[k + 'cS'] = ''; p[k + 'c'] = ''; } else { p[k + 'cS'] = d.v; p[k + 'c'] = d.v === 'กำหนดเอง' ? '' : d.v; }
      saveDraft(); drawBody();
    }
    else if (a === 'view') { viewImg(d.k); }
    else if (a === 'kind') {
      const p = S.p[+d.i], k = d.k, g = k[0];
      if (p[g + 'nw'] === d.v) { p[g + 'nw'] = ''; p[g + 'st'] = ''; }
      else { p[g + 'nw'] = d.v; p[g + 'st'] = p[g + 'st'] || nowHM(); }
      saveDraft(); drawBody();
    }
    else if (a === 'ctimeon') { S.time = (typeof S.time === 'string' && S.time) ? '' : nowHM(); saveDraft(); drawBody(); }
    else if (a === 'save') {
      paint();
      const top = checkTop(), cs = S.p.map(check);
      q('#piTop').innerHTML = list(top, []);
      const first = cs.findIndex(c => c.err.length);
      if (top.length || first >= 0) {
        say('ยังบันทึกไม่ได้ ดูข้อความสีแดง');
        const x = top.length ? q('#piTop') : q('#piW' + first); if (x.scrollIntoView) x.scrollIntoView({ block: 'center' });
        return;
      }
      const ps = S.p.filter(p => !p.empty && p.hn.trim()), warn = [];
      S.p.forEach(p => check(p).warn.forEach(m => warn.push('HN ' + p.hn.trim() + ' • ' + m)));
      const old = await loadMonth(monthOf(S.date)), over = [...new Set(ps.map(p => p.hn.trim()))].filter(h => old.some(r => r.date === S.date && r.time === S.time && r.hn === h));
      if (over.length) warn.push('HN ' + over.join(', ') + ' มีบันทึกวันและเวลานี้แล้ว การบันทึกจะเขียนทับ');
      const dup = ps.filter(p => !p.extra).map(p => p.hn.trim()).filter((h, n, a) => a.indexOf(h) !== n);
      if (dup.length) warn.push('ใส่ HN ซ้ำ: ' + [...new Set(dup)].join(', '));
      if (warn.length && !(await ask(warn))) return;
      const seen = {};
      const recs = ps.map(p => { const h = p.hn.trim(), r = { date: S.date, time: S.time, hn: h, n: seen[h] = (seen[h] || 0) + 1 }; FIELDS.forEach(k => r[k] = p[k] || ''); ['pa', 'ps', 'ha', 'hs'].forEach(k => r[k + 'd'] = p[k] === 'มี' ? compose(p, k) : ''); return cleanRec(r); }).filter(Boolean);
      await saveRecords(recs);
      const bk = await autoBackup();
      say('บันทึกแล้ว ' + recs.length + ' คน ✓' + (bk === 'folder' ? ' • สำรองลงโฟลเดอร์แล้ว' : bk ? ' • สำรองไฟล์ลงเครื่องแล้ว (Downloads)' : ' (กด “ล้างฟอร์ม” เพื่อเริ่มชุดใหม่)')); drawBody();
    }
    else if (a === 'reset') {
      if (!confirm('ล้างฟอร์มผู้ป่วยทั้งหมด? (ข้อมูลที่บันทึกแล้วไม่หาย)')) return;
      S.p = Array.from({ length: 6 }, blank); S.time = ''; S.date = today(); saveDraft(); drawBody(); scrollTo(0, 0);
    }
    else if (a === 'del') {
      if (!confirm('ลบรายการนี้?')) return;
      await KV.set('h:' + d.m, (await loadMonth(d.m)).filter(r => r.id !== d.id)); say('ลบแล้ว'); fillReport();
    }
    else if (a === 'delimg') { delete IMG[d.k]; await KV.set('img', IMG); drawBody(); }
    else if (a === 'print') { try { window.print(); } catch (x) { say('เครื่องนี้พิมพ์ไม่ได้'); } }
    else if (a === 'backup') { const how = await exportData(); say(how === 'folder' ? 'สำรองลงโฟลเดอร์แล้ว ✓' : 'ดาวน์โหลดไฟล์สำรองแล้ว'); drawBody(); }
    else if (a === 'pickdir') { pickFolder(); }
    else if (a === 'cleardir') { if (confirm('เลิกใช้โฟลเดอร์สำรอง? (ไฟล์ที่สำรองไว้แล้วไม่ถูกลบ)')) clearFolder(); }
  });
  document.addEventListener('input', e => {
    const t = e.target; if (!t.dataset || !t.dataset.pi) return;
    if (t.dataset.pi === 'date') { S.date = t.value; saveDraft(); }
    else if (t.dataset.pi === 'hn') { S.p[+t.dataset.i].hn = t.value; saveDraft(); }
    else if (t.dataset.pi === 'ktime') { S.p[+t.dataset.i][t.dataset.k] = t.value; saveDraft(); }
    else if (t.dataset.pi === 'ctime') { S.time = HM.test(t.value) ? t.value : ''; saveDraft(); }
    else if (t.dataset.pi === 'rc') { const p = S.p[+t.dataset.i], k = t.dataset.k; p[k + 'Rc'] = t.value; p[k + 'R'] = treatText(p, k); saveDraft(); }
    else if (t.dataset.pi === 'oth') { const p = S.p[+t.dataset.i], k = t.dataset.k; p[k + 'O'] = t.value; p[k + 'd'] = compose(p, k); saveDraft(); }
    else if (t.dataset.pi === 'det') { S.p[+t.dataset.i][t.dataset.k] = t.value; saveDraft(); }
  });
  document.addEventListener('input', e => { if (e.target.dataset && e.target.dataset.pi) paint(); });
  document.addEventListener('change', e => {
    const t = e.target; if (!t.dataset || !t.dataset.pi) return;
    const a = t.dataset.pi;
    if (a === 'den') { const m = t.dataset.m, v = t.value; KV.get('den:' + m).then(d => KV.set('den:' + m, cleanDen(Object.assign({}, d, { [t.dataset.k]: v })))).then(() => { try { localStorage.setItem(HAS, '1'); } catch (e) {} say('บันทึกตัวหารแล้ว'); fillReport(); }); }
    else if (a === 'sel') {
      const p = S.p[+t.dataset.i], k = t.dataset.k; p[k + t.dataset.w] = t.value;
      p[k + 'd'] = compose(p, k); saveDraft(); drawBody();
      if ((p[k + 'P'] || '').startsWith('อื่นๆ')) { const x = q(`input[data-pi="oth"][data-i="${t.dataset.i}"][data-k="${k}"]`); if (x) x.focus(); }
    }
    else if (a === 'month') { repMonth = t.value; fillReport(); }
    else if (a === 'amonth') { if (t.value) { repMonth = t.value; fillAna(); } }
    else if (a === 'arange') { anaRange = +t.value || 1; fillAna(); }
    else if (a === 'autoon') { const c = autoCfg(); c.on = t.checked; setAuto(c); say(c.on ? 'เปิดสำรองอัตโนมัติ' : 'ปิดสำรองอัตโนมัติ'); }
    else if (a === 'automode') { const c = autoCfg(); c.mode = t.value; setAuto(c); say('ตั้งความถี่แล้ว'); }
    else if (a === 'file' && t.files && t.files[0]) {
      const k = t.dataset.k, img = new Image(), u = URL.createObjectURL(t.files[0]);
      img.onload = async () => {
        const m = Math.min(1, 900 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = img.width * m; c.height = img.height * m; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        IMG[k] = c.toDataURL('image/jpeg', .8); await KV.set('img', IMG); URL.revokeObjectURL(u); drawBody();
      };
      img.onerror = () => say('เปิดรูปไม่ได้'); img.src = u;
    }
  });

  return { homeHTML, after, exportObj, importObj, writeBackup, home() { sub = 'form'; } };
})();
