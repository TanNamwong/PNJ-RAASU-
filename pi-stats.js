'use strict';
/* PNJ RAASU – วิเคราะห์สถิติ PI / Phlebitis (คำนวณในเครื่อง ไม่ส่งข้อมูลออกนอกเครื่อง)
   analyze(rows) → ตัวเลขสถิติ • html(cur, prev, meta) → หน้าจอวิเคราะห์ */
const PIS = (() => {
  const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const SEVERE = ['Stage 3', 'Stage 4', 'Unstageable', 'DTPI'];
  const ALIAS = { 'KCl': 'Potassium chloride (KCl)', 'Cordarone': 'Amiodarone (Cordarone)', 'Contrast': 'สารทึบรังสี', 'เปลี่ยนตำแหน่งให้ยา': 'ถอดสายและเปลี่ยนตำแหน่ง', 'ก้นกบ': 'ก้นกบ/กระเบนเหน็บ' };
  const al = v => ALIAS[v] || v;
  const SHIFTS = [['ดึก 00-08', 0, 8], ['เช้า 08-16', 8, 16], ['บ่าย 16-24', 16, 24]];
  const hourOf = t => { t = String(t); return t.includes(':') ? +t.slice(0, 2) + +t.slice(3, 5) / 60 : +t; };
  const shiftOf = t => { const h = hourOf(t); return SHIFTS.findIndex(s => h >= s[1] && h < s[2]); };
  const pct = (a, b) => b ? Math.round(a * 1000 / b) / 10 : 0;
  const rate = (a, b) => b ? Math.round(a * 10000 / b) / 10 : 0; // ต่อ 1000 วันนอน
  const uniq = a => [...new Set(a)];

  /* ---------- แปลงข้อความ เช่น "PI2/ก้นกบ" "IAD Cat 1/ก้น" "gr.2/แขนซ้าย" ---------- */
  const key = r => r.date + String(Math.round(hourOf(r.time) * 60)).padStart(5, '0');
  function parsePI(d) {
    const s = String(d || '').trim(), parts = s.split('/'), tag = parts[0].trim();
    const m = tag.match(/^(MDRPI|MMPI|MARSI|IAD|PI)\s*(.*)$/i);
    if (!m) return { type: 'PI', grade: '', site: s };
    let type = m[1].toUpperCase(); if (type === 'IAD' && /stage|unstage|dtp?i/i.test(m[2])) type = 'MDRPI';
    const rest = m[2].trim(), site = parts.slice(1).join('/').trim();
    let grade = '';
    if (/unstage/i.test(rest)) grade = 'Unstageable';
    else if (/dtp?i/i.test(rest)) grade = 'DTPI';
    else if (type === 'IAD') { const c = rest.match(/(\d)/); if (c) grade = 'Cat ' + c[1]; }
    else if (type === 'PI' || type === 'MDRPI') { const c = rest.match(/(\d)/); if (c) grade = 'Stage ' + c[1]; }
    return { type, grade, site };
  }
  function parsePh(d) {
    const s = String(d || '').trim(), g = s.match(/gr\.?\s*(\d)/i);
    if (g) return { grade: 'gr.' + g[1], site: s.split('/').slice(1).join('/').trim() };
    return { grade: '', site: s };
  }
  const tokens = r => String(r || '').split(', ').map(x => x.trim()).filter(Boolean);

  /* ---------- คำนวณ ---------- */
  /* ช่วงเชื่อมั่น 95%: อัตรา = Poisson (Byar), สัดส่วน = Wilson */
  const r1 = v => Math.round(v * 10) / 10;
  const ciRate = (x, den, k) => { if (!den) return null; const lo = x ? x * Math.pow(1 - 1 / (9 * x) - 1.96 / (3 * Math.sqrt(x)), 3) : 0, u = x + 1, hi = u * Math.pow(1 - 1 / (9 * u) + 1.96 / (3 * Math.sqrt(u)), 3); return [r1(lo * k / den), r1(hi * k / den)]; };
  const ciProp = (x, n) => { if (!n) return null; const z = 1.96, p = x / n, d = 1 + z * z / n, c = p + z * z / (2 * n), h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)); return [r1(Math.max(0, (c - h) / d) * 100), r1(Math.min(1, (c + h) / d) * 100)]; };
  const dayN = d => Date.parse(d) / 864e5;

  /* rows = ช่วงที่วิเคราะห์, hist = บันทึกก่อนช่วง (กันนับแผล/การอักเสบเดิมซ้ำ), den = ตัวหารจริงของหอ */
  function analyze(rows, hist, den) {
    const A = { rows: rows.length, pts: new Set(), pd: new Set(), items: [], byDay: {}, byHn: {} };
    const inRange = new Set(rows);
    (hist || []).concat(rows).sort((a, b) => key(a).localeCompare(key(b))).forEach(r => {
      if (inRange.has(r)) {
      A.pts.add(r.hn); A.pd.add(r.date + '|' + r.hn);
      const rec = (A.byHn[r.hn] = A.byHn[r.hn] || []); rec.push(r);
      }
      const hn = r.hn;
      const add = (kind, where, d, isNew, tm, treat, cause, kd) => {
        const x = kind === 'pi' ? parsePI(d) : parsePh(d);
        A.items.push({ kind: kind === 'pi' && /^(IAD|MARSI)$/.test(x.type) ? 'sk' : kind, hn, where, isNew, kind2: kd || '', date: r.date, time: tm || r.time, row: r, type: x.type || '', grade: x.grade, site: al(x.site), treat: tokens(treat).map(al), cause: al(cause || '') });
      };
      if (r.pa === 'มี') add('pi', r.pk === 'เพิ่มใหม่' ? 'inp' : 'adm', r.pad, r.pk === 'เพิ่มใหม่', r.pk === 'เพิ่มใหม่' ? r.ptm : r.pat, r.paR);
      if (r.ps === 'มี') add('pi', 'inp', r.psd, !!r.pnw && r.pnw !== 'ตำแหน่งเดิม', r.pst, r.psR, '', r.pnw);
      if (r.ha === 'มี') add('ph', r.hk === 'เพิ่มใหม่' ? 'inp' : 'adm', r.had, r.hk === 'เพิ่มใหม่', r.hk === 'เพิ่มใหม่' ? r.htm : r.hat, r.haR, r.hac);
      if (r.hs === 'มี') add('ph', 'inp', r.hsd, !!r.hnw && r.hnw !== 'ตำแหน่งเดิม', r.hst, r.hsR, r.hsc, r.hnw);
    });
    // เหตุการณ์เดียวกัน = HN + ประเภท + ตำแหน่ง ที่บันทึกห่างกันไม่เกิน 30 วัน (กติกาของแอพ)
    const eps = {};
    A.items.forEach(x => {
      const k = [x.hn, x.kind, x.type, x.site].join('|'); let e = eps[k];
      const re = x.kind2 === 'เกิดซ้ำ', fresh = !e || dayN(x.date) - e.last > 30 || (re && !e.re);
      if (fresh) e = eps[k] = { hosp: x.isNew };
      e.re = re;
      e.last = dayN(x.date); x.isNew = fresh && e.hosp; x.hosp = e.hosp;
    });
    A.items = A.items.filter(x => inRange.has(x.row));
    const it = A.items, sk = it.filter(x => x.kind === 'sk'), pi = it.filter(x => x.kind === 'pi'), ph = it.filter(x => x.kind === 'ph');
    const hnSet = a => new Set(a.map(x => x.hn));
    A.nPts = A.pts.size; A.nPd = A.pd.size;
    A.pi = { pts: hnSet(pi).size, adm: hnSet(pi.filter(x => x.where === 'adm')).size, inp: hnSet(pi.filter(x => x.where === 'inp')).size, nw: hnSet(pi.filter(x => x.isNew)).size, severe: hnSet(pi.filter(x => SEVERE.includes(x.grade))).size, severeNew: hnSet(pi.filter(x => x.isNew && SEVERE.includes(x.grade))).size };
    A.ph = { pts: hnSet(ph).size, adm: hnSet(ph.filter(x => x.where === 'adm')).size, inp: hnSet(ph.filter(x => x.where === 'inp')).size, nw: hnSet(ph.filter(x => x.isNew)).size, severe: hnSet(ph.filter(x => /gr\.[34]/.test(x.grade))).size };
    const kc = arr => { const m = { 'ครั้งแรก': 0, 'ตำแหน่งเดิม': 0, 'ตำแหน่งใหม่': 0 }; uniq(arr.filter(x => m[x.kind2] !== undefined).map(x => x.hn + '|' + x.kind2)).forEach(k => m[k.split('|')[1]]++); return m; };
    A.pi.kinds = kc(pi); A.ph.kinds = kc(ph);
    const d = den || {};
    A.den = d; A.pdUse = d.pd || A.nPd; A.real = !!d.pd;
    A.pi.sev = hnSet(pi.filter(x => x.hosp && SEVERE.includes(x.grade))).size;
    A.pi.s2 = hnSet(pi.filter(x => x.hosp && x.grade && x.grade !== 'Stage 1')).size;
    A.ph.ep = ph.filter(x => x.isNew).length;
    A.sk = { iad: hnSet(sk.filter(x => x.type === 'IAD')).size, marsi: hnSet(sk.filter(x => x.type === 'MARSI')).size, iadNew: hnSet(sk.filter(x => x.type === 'IAD' && x.isNew)).size, marsiNew: hnSet(sk.filter(x => x.type === 'MARSI' && x.isNew)).size };
    [A.pi, A.ph].forEach(o => { o.prev = pct(o.pts, A.nPts); o.prevCI = ciProp(o.pts, A.nPts); });
    A.pi.rate = rate(A.pi.nw, A.pdUse); A.pi.ci = ciRate(A.pi.nw, A.pdUse, 1000);
    A.ph.rate = rate(A.ph.ep, A.pdUse); A.ph.ci = ciRate(A.ph.ep, A.pdUse, 1000);
    A.ph.per100 = d.lines ? pct(A.ph.ep, d.lines) : null; A.ph.ci100 = ciRate(A.ph.ep, d.lines, 100);
    A.ph.perCd = d.cd ? rate(A.ph.ep, d.cd) : null; A.ph.ciCd = ciRate(A.ph.ep, d.cd, 1000);
    const dist = (arr, f) => { const m = {}; uniq(arr.map(x => f(x) ? x.hn + '|' + f(x) : '')).filter(Boolean).forEach(k => { const l = k.slice(k.indexOf('|') + 1); m[l] = (m[l] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
    A.d = {
      piType: dist(pi, x => x.type), piGrade: dist(pi, x => x.grade ? (x.type === 'PI' || x.type === 'IAD' ? x.grade : x.type + ' ' + x.grade) : ''), piSite: dist(pi, x => x.site),
      phGrade: dist(ph, x => x.grade), phSite: dist(ph, x => x.site), phCause: dist(ph, x => x.cause),
      piTreat: (() => { const m = {}; uniq(pi.flatMap(x => x.treat.map(t => x.hn + '|' + t))).forEach(k => { const t = k.slice(k.indexOf('|') + 1); m[t] = (m[t] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); })(),
      phTreat: (() => { const m = {}; uniq(ph.flatMap(x => x.treat.map(t => x.hn + '|' + t))).forEach(k => { const t = k.slice(k.indexOf('|') + 1); m[t] = (m[t] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); })()
    };
    const shift = arr => { const c = [0, 0, 0]; uniq(arr.filter(x => x.isNew).map(x => x.hn + '|' + x.date + '|' + shiftOf(x.time))).forEach(k => { const s = +k.split('|')[2]; if (s >= 0) c[s]++; }); return c; };
    A.shiftPi = shift(pi); A.shiftPh = shift(ph);
    // คุณภาพข้อมูล
    A.q = {
      noKind: new Set(rows.filter(r => (r.ps === 'มี' && !r.pnw) || (r.hs === 'มี' && !r.hnw)).map(r => r.hn)).size,
      piNoGrade: hnSet(pi.filter(x => !x.grade && x.type !== 'MMPI')).size,
      noSite: hnSet(it.filter(x => !x.site)).size,
      phNoCause: hnSet(ph.filter(x => !x.cause)).size,
      piNoTreat: hnSet(pi.filter(x => !x.treat.length)).size,
      phNoTreat: hnSet(ph.filter(x => !x.treat.length)).size
    };
    // ผู้ป่วยที่ควรติดตาม: ดูบันทึกล่าสุดของแต่ละ HN
    A.follow = Object.entries(A.byHn).map(([hn, rs]) => {
      const last = rs.slice().sort((a, b) => key(b).localeCompare(key(a)))[0], li = it.filter(x => x.hn === hn && x.row.date === last.date && x.row.time === last.time);
      const tags = [];
      const lp = li.filter(x => x.kind === 'pi'), lh = li.filter(x => x.kind === 'ph');
      lp.forEach(x => { if (SEVERE.includes(x.grade)) tags.push(['r', 'PI รุนแรง ' + x.grade]); else if (x.isNew) tags.push(['y', 'PI ใหม่']); });
      lh.forEach(x => { if (/gr\.[34]/.test(x.grade)) tags.push(['r', 'Phlebitis ' + x.grade]); else if (x.isNew) tags.push(['y', 'Phlebitis ใหม่']); });
      if (lp.length && lh.length) tags.push(['y', 'พบทั้ง PI+Phlebitis']);
      return { hn, tags: tags.filter((t, i) => tags.findIndex(u => u[1] === t[1]) === i), last };
    }).filter(x => x.tags.length).sort((a, b) => b.tags.filter(t => t[0] === 'r').length - a.tags.filter(t => t[0] === 'r').length).slice(0, 20);
    return A;
  }

  /* ---------- ข้อเสนอแนะอัตโนมัติ (กฎอย่างง่าย) ---------- */
  const SITE_ADV = [
    [/ก้นกบ|สะโพก|ก้น|สะบัก|หลัง|รองนั่ง/, 'ส่วนหลัง/สะโพก: จัดตารางพลิกตัวตามความเสี่ยงรายบุคคล, ตะแคงประมาณ 30°, ยกหัวเตียงต่ำที่สุดเท่าที่อาการอนุญาต, ใช้พื้นผิวลดแรงกดตามความเสี่ยง'],
    [/ส้นเท้า|ตาตุ่ม/, 'ส้นเท้า: หนุนตลอดแนวน่องให้ส้นลอยพ้นที่นอน'],
    [/ใบหู|จมูก|ปาก|ท้ายทอย/, 'ศีรษะ/ใบหน้า: ตรวจผิวใต้และรอบอุปกรณ์ จัดตำแหน่งอุปกรณ์ใหม่ และใช้วัสดุปิดแผลป้องกันตามความเหมาะสม']
  ];
  const TYPE_ADV = {
    MDRPI: 'MDRPI: เลือกขนาดอุปกรณ์ให้พอดี ตรวจผิวใต้อุปกรณ์สม่ำเสมอ และลดแรงกดจากอุปกรณ์',
    MMPI: 'MMPI: ตรวจเยื่อบุใต้ท่อ/สาย และเปลี่ยนตำแหน่งตรึงเท่าที่ทำได้ (ไม่จัดระดับ Stage)'
  };
  const CAUSE_ADV = [
    [/nicardipine/i, 'Nicardipine: เอกสารกำกับยาระบุให้เปลี่ยนตำแหน่งทุก 12 ชม. หากให้ทางหลอดเลือดดำส่วนปลาย'],
    [/cordarone|amiodarone/i, 'Amiodarone: ความเข้มข้นเกิน 2 mg/mL ให้ทางหลอดเลือดดำส่วนกลาง (ตามเอกสารกำกับยา)'],
    [/kcl|potassium/i, 'KCl (ยาความเสี่ยงสูง): เจือจางและใช้เครื่องควบคุมการให้สารน้ำตามแนวปฏิบัติของโรงพยาบาล'],
    [/labetalol|omeprazole/i, 'Labetalol/Omeprazole: ทบทวนการเจือจางและอัตราให้ยาตามเอกสารกำกับยากับเภสัชกร'],
    [/contrast|สารทึบ/i, 'สารทึบรังสี: ตรวจสอบสายก่อนฉีด เฝ้าระวังการรั่วออกนอกหลอดเลือด (extravasation)']
  ];
  const ciT = c => c ? ` (95% CI ${c[0]}–${c[1]})` : '';

  function insights(c, p) {
    const L = [], add = (lv, t, adv) => L.push({ lv, t, adv: adv || [] });
    if (!c.rows) return L;
    const est = c.real ? '' : ' [ค่าประมาณ: ยังไม่ได้กรอกวันนอนจริง]';
    const cmp = (now, old, ci) => !p || p.real !== c.real || !ci ? '' : ` • ช่วงก่อน ${old}${old >= ci[0] && old <= ci[1] ? ' (อยู่ในช่วง CI ยังสรุปว่าเปลี่ยนแปลงจริงไม่ได้)' : ''}`;
    if (c.pi.nw) add('y', `แผลกดทับเกิดใหม่ใน รพ. ${c.pi.nw} ราย = ${c.pi.rate} ต่อ 1,000 วันนอน${ciT(c.pi.ci)}${p ? cmp(c.pi.rate, p.pi.rate, c.pi.ci) : ''}${est}`,
      ['ประเมินความเสี่ยงซ้ำ (เช่น Braden) ร่วมกับการตรวจผิวหนังและดุลยพินิจทางคลินิก'].concat(c.d.piType.map(x => TYPE_ADV[x[0]]).filter(Boolean), [...new Set(c.d.piSite.slice(0, 3).map(([s]) => (SITE_ADV.find(a => a[0].test(s)) || [])[1]).filter(Boolean))]));
    else add('g', 'ไม่พบบันทึกแผลกดทับเกิดใหม่ใน รพ.' + est);
    if (c.pi.sev) add('r', `แผลกดทับใน รพ. ระดับ Stage 3, 4, Unstageable หรือ DTPI ${c.pi.sev} ราย`, ['ทบทวนรายกรณี รายงานอุบัติการณ์ และส่งทีมดูแลแผล']);
    if (c.sk.iad) add('y', `IAD ${c.sk.iad} ราย (ไม่ใช่แผลกดทับ จึงไม่รวมในอัตรา PI)`, ['ทำความสะอาดหลังขับถ่ายด้วยผลิตภัณฑ์ pH ใกล้เคียงผิว และทาสารปกป้องผิว']);
    if (c.sk.marsi) add('y', `MARSI ${c.sk.marsi} ราย (ไม่ใช่แผลกดทับ จึงไม่รวมในอัตรา PI)`, ['เลือกวัสดุยึดติดให้เหมาะกับผิว ใช้ฟิล์มปกป้องผิว และลอกช้าๆ โดยพยุงผิว']);
    if (c.ph.ep) {
      const main = c.ph.per100 !== null ? `${c.ph.per100} ต่อ 100 สาย${ciT(c.ph.ci100)}` : c.ph.perCd !== null ? `${c.ph.perCd} ต่อ 1,000 วันคาสาย${ciT(c.ph.ciCd)}` : `${c.ph.rate} ต่อ 1,000 วันนอน${ciT(c.ph.ci)}${est}`;
      add('y', `Phlebitis เกิดใหม่ ${c.ph.ep} ครั้ง = ${main}`, ['ตรวจตำแหน่งให้สารน้ำอย่างน้อยทุกเวร และถอดสายเมื่อมีอาการอักเสบ'].concat([...new Set(c.d.phCause.map(([z]) => (CAUSE_ADV.find(a => a[0].test(z)) || [])[1]).filter(Boolean))]));
    } else add('g', 'ไม่พบบันทึก Phlebitis เกิดใหม่ใน รพ.');
    if (c.ph.severe) add('r', `พบ Phlebitis ระดับ 3–4 จำนวน ${c.ph.severe} ราย (รวมแรกรับ)`, ['ถอดสายสวน รายงานแพทย์ และติดตามอาการติดเชื้อ']);
    const q = c.q, miss = [['ไม่ระบุสถานะ', q.noKind], ['PI ไม่ระบุระดับ', q.piNoGrade], ['ไม่ระบุตำแหน่ง', q.noSite], ['Phlebitis ไม่ระบุสาเหตุ', q.phNoCause]].filter(x => x[1]).map(x => x[0] + ' ' + x[1] + ' ราย');
    if (miss.length) add('y', 'ข้อมูลไม่ครบ ผลอาจต่ำกว่าจริง: ' + miss.join(' • '));
    return L;
  }

  const REFS = `<details class="st-note"><summary><b>นิยาม วิธีคำนวณ และเอกสารอ้างอิง</b></summary><ul>
<li>อัตรา PI = ผู้ป่วยเกิดแผลใหม่ใน รพ. ÷ วันนอนรวม × 1,000 (AHRQ). นับ PI, MDRPI, MMPI ไม่นับแผลแรกรับ IAD และ MARSI</li>
<li>ความชุกในช่วง = ผู้ป่วยที่พบ (รวมแรกรับ) ÷ ผู้ป่วยที่ประเมิน × 100</li>
<li>Phlebitis = ครั้งที่เกิดใหม่ ÷ จำนวนสาย × 100 (INS) หรือ ÷ วันคาสาย × 1,000; ระดับ 0–4 ตาม INS Phlebitis Scale</li>
<li>95% CI: อัตราใช้ Poisson (Byar), สัดส่วนใช้ Wilson</li>
<li>กติกาของแอพ: HN ประเภท และตำแหน่งเดียวกัน ห่างกันไม่เกิน 30 วัน นับเป็นเหตุการณ์เดียว</li>
<li>EPUAP/NPIAP/PPPIA. Prevention and Treatment of Pressure Ulcers/Injuries: Clinical Practice Guideline, 2019</li>
<li>AHRQ. Preventing Pressure Ulcers in Hospitals: A Toolkit</li>
<li>Infusion Nurses Society. Infusion Therapy Standards of Practice</li>
<li>Beeckman D, et al. Proceedings of the Global IAD Expert Panel, 2015</li>
<li>Ray-Barruel G, et al. Infusion phlebitis assessment measures: a systematic review. J Eval Clin Pract, 2014 (แบบวัด phlebitis ยังมีหลักฐานความตรงจำกัด)</li></ul></details>`;

  /* ตารางตัวชี้วัด ใช้ทั้งหน้ารายงานและวิเคราะห์ */
  function summary(c) {
    const tr = (n, f, v, ci) => `<tr><td>${n}<br><small>${f}</small></td><td><b>${v}</b>${ci ? `<br><small>CI ${ci[0]}–${ci[1]}</small>` : ''}</td></tr>`;
    const u = c.real ? 'วันนอนจริง ' + c.pdUse : 'ประมาณจากวันที่มีบันทึก ' + c.pdUse;
    return `<div class="pi-tw"><table class="pi-t st-mt"><tr><th>ตัวชี้วัด</th><th>ผล</th></tr>`
      + tr('อัตรา PI เกิดใน รพ. /1,000 วันนอน', `${c.pi.nw} ราย ÷ ${u}`, c.pi.rate, c.pi.ci)
      + tr('PI ใน รพ. ตั้งแต่ Stage 2 ขึ้นไป', 'รวม Unstageable, DTPI', c.pi.s2 + ' ราย')
      + tr('ความชุก PI ในช่วง (%)', `${c.pi.pts} ÷ ${c.nPts} ราย`, c.pi.prev, c.pi.prevCI)
      + tr('Phlebitis ต่อ 100 สาย', c.den.lines ? `${c.ph.ep} ครั้ง ÷ ${c.den.lines} สาย` : 'ต้องกรอกจำนวนสาย', c.ph.per100 === null ? '–' : c.ph.per100, c.ph.ci100)
      + tr('Phlebitis /1,000 วันคาสาย', c.den.cd ? `${c.ph.ep} ครั้ง ÷ ${c.den.cd} วัน` : 'ต้องกรอกวันคาสาย', c.ph.perCd === null ? '–' : c.ph.perCd, c.ph.ciCd)
      + tr('ความชุก Phlebitis ในช่วง (%)', `${c.ph.pts} ÷ ${c.nPts} ราย`, c.ph.prev, c.ph.prevCI)
      + tr('IAD / MARSI', 'แยกจากแผลกดทับ', c.sk.iad + ' / ' + c.sk.marsi + ' ราย') + '</table></div>';
  }

  /* ---------- วาดหน้าจอ ---------- */
  const bars = (list, cls, empty, max) => {
    if (!list.length) return `<div class="st-em">${empty || 'ยังไม่มีข้อมูล'}</div>`;
    const mx = Math.max(...list.map(x => x[1]));
    return list.slice(0, max || 8).map(([l, n]) => `<div class="st-b"><span class="st-l">${E(l)}</span><span class="st-t"><i class="${cls}" style="width:${Math.max(4, n * 100 / mx)}%"></i></span><b>${n}</b></div>`).join('');
  };
  const delta = (a, b, lowerBetter) => {
    if (b === undefined || b === null) return '';
    if (a === b) return '<em class="st-d">= ก่อนหน้า</em>';
    const up = a > b, good = lowerBetter ? !up : up;
    return `<em class="st-d ${good ? 'ok' : 'bad'}">${up ? '▲' : '▼'} ${Math.abs(Math.round((a - b) * 10) / 10)}</em>`;
  };
  const kpi = (v, l, cls, d, sub) => `<div class="st-k ${cls || ''}"><b>${v}</b><span>${l}</span>${d || ''}${sub ? `<small>${sub}</small>` : ''}</div>`;
  function trend(buckets, labelEvery) {
    if (!buckets.length) return '';
    const W = 340, H = 110, pl = 22, pb = 18, n = buckets.length, mx = Math.max(1, ...buckets.map(b => Math.max(b.pi, b.ph))), bw = (W - pl) / n;
    let s = `<svg viewBox="0 0 ${W} ${H}" class="st-svg" role="img" aria-label="แนวโน้มจำนวนผู้ป่วยที่พบ"><line x1="${pl}" y1="${H - pb}" x2="${W}" y2="${H - pb}" stroke="#0002"/>`;
    s += `<text x="0" y="12" font-size="9" fill="#6b8088">${mx}</text><text x="0" y="${H - pb}" font-size="9" fill="#6b8088">0</text>`;
    buckets.forEach((b, i) => {
      const x = pl + i * bw, h = v => (H - pb - 14) * v / mx, w = Math.max(2, Math.min(10, bw * .38));
      s += `<rect x="${x + bw / 2 - w - .5}" y="${H - pb - h(b.pi)}" width="${w}" height="${h(b.pi)}" rx="1.5" fill="var(--pi)"/><rect x="${x + bw / 2 + .5}" y="${H - pb - h(b.ph)}" width="${w}" height="${h(b.ph)}" rx="1.5" fill="var(--ph)"/>`;
      if (i % labelEvery === 0) s += `<text x="${x + bw / 2}" y="${H - 5}" font-size="8.5" fill="#6b8088" text-anchor="middle">${E(b.l)}</text>`;
    });
    return s + '</svg><div class="st-lg"><span class="p">ผู้ป่วยที่พบ PI</span><span class="h">ผู้ป่วยที่พบ Phlebitis</span></div>';
  }
  function html(cur, prev, meta) {
    // meta: {months:[...], byBucket:[{l,pi,ph}], every, rangeLabel, perMonth:[...]}
    if (!cur.rows) return '<div class="empty" style="padding:24px 0">ยังไม่มีข้อมูลในช่วงที่เลือก — บันทึกผลประเมินแล้วหน้านี้จะวิเคราะห์ให้อัตโนมัติ</div>';
    const hp = prev && prev.nPd, pv = k => hp && (!k.endsWith('rate') || prev.real === cur.real) ? prev[k.split('.')[0]][k.split('.')[1]] : undefined;
    const ins = insights(cur, hp ? prev : null);
    const ico = { r: '🔴', y: '🟡', g: '🟢' };
    let h = `<div class="st-kg">${kpi(cur.nPts, 'ผู้ป่วยที่ประเมิน', '', hp ? delta(cur.nPts, prev.nPts) : '', cur.pdUse + (cur.real ? ' วันนอนจริง • ' : ' วันที่มีบันทึก • ') + cur.rows + ' ครั้ง')}`
      + kpi(cur.pi.pts, 'ผู้ป่วยพบ PI', 'p', delta(cur.pi.prev, pv('pi.prev'), true), 'ความชุก ' + cur.pi.prev + '%')
      + kpi(cur.pi.nw, 'PI เกิดใหม่', 'p', delta(cur.pi.rate, pv('pi.rate'), true), cur.pi.rate + ' /1,000 วันนอน')
      + kpi(cur.ph.pts, 'ผู้ป่วยพบ Phlebitis', 'h', delta(cur.ph.prev, pv('ph.prev'), true), 'ความชุก ' + cur.ph.prev + '%')
      + kpi(cur.ph.ep, 'Phlebitis เกิดใหม่ (ครั้ง)', 'h', delta(cur.ph.rate, pv('ph.rate'), true), cur.ph.rate + ' /1,000 วันนอน') + '</div>';
    h += `<div class="st-note">▲▼ เทียบกับช่วงก่อนหน้า (${E(meta.prevLabel || '-')}) • ลูกศรสีเขียว = ดีขึ้น สีแดง = แย่ลง • จำนวนน้อยผันผวนสูง ให้ดู 95% CI ประกอบ</div>`;
    h += summary(cur);
    h += `<h3 class="st-h">💡 ข้อสังเกตและข้อเสนอแนะ</h3><div class="st-ins">${ins.map(i => `<div class="st-i ${i.lv}"><div>${ico[i.lv]} ${E(i.t)}</div>${i.adv.length ? '<ul>' + i.adv.map(a => `<li>${E(a)}</li>`).join('') + '</ul>' : ''}</div>`).join('')}</div>`;
    h += `<p class="st-note">ข้อเสนอแนะมาจากกฎที่ตั้งไว้ในแอพ ไม่ใช่การวินิจฉัยสาเหตุ ใช้ประกอบการประชุม/ทบทวนของทีม ไม่ทดแทนแนวปฏิบัติและดุลยพินิจทางวิชาชีพของหน่วยงาน</p>`;
    if (cur.follow.length) h += `<h3 class="st-h">🚩 ผู้ป่วยที่ควรติดตาม (จากบันทึกล่าสุด)</h3><div class="st-fl">${cur.follow.map(f => `<div><b>HN ${E(f.hn)}</b> ${f.tags.map(t => `<span class="st-tg ${t[0]}">${E(t[1])}</span>`).join('')}<small>${E(f.last.date.split('-').reverse().join('/'))}</small></div>`).join('')}</div>`;
    h += `<h3 class="st-h">📈 แนวโน้ม <small>${E(meta.trendLabel)}</small></h3>${trend(meta.byBucket, meta.every)}`;
    if (meta.perMonth && meta.perMonth.length > 1) h += `<div class="pi-tw"><table class="pi-t st-mt"><tr><th>เดือน</th><th>ผู้ป่วย</th><th class="tp">PI</th><th class="tp">ใหม่</th><th class="tp">/1,000</th><th class="tq">Ph</th><th class="tq">ครั้ง</th><th class="tq">/1,000</th></tr>${meta.perMonth.map(m => `<tr><td>${E(m.l)}</td><td>${m.a.nPts}</td><td class="cp">${m.a.pi.pts}</td><td class="cp">${m.a.pi.nw}</td><td class="cp">${m.a.pi.rate}</td><td class="cq">${m.a.ph.pts}</td><td class="cq">${m.a.ph.ep}</td><td class="cq">${m.a.ph.rate}</td></tr>`).join('')}</table></div>`;
    h += `<div class="st-g2"><div><h3 class="st-h">🛏️ PI ตามประเภท</h3>${bars(cur.d.piType, 'p')}</div><div><h3 class="st-h">🛏️ PI ตามเกรด</h3>${bars(cur.d.piGrade, 'p')}</div></div>`
      + `<h3 class="st-h">🛏️ PI ตามตำแหน่ง</h3>${bars(cur.d.piSite, 'p', '', 8)}`
      + `<div class="st-g2"><div><h3 class="st-h">💉 Phlebitis ตามระดับ</h3>${bars(cur.d.phGrade, 'h')}</div><div><h3 class="st-h">💉 ตามตำแหน่ง</h3>${bars(cur.d.phSite, 'h')}</div></div>`
      + `<h3 class="st-h">💉 สาเหตุ Phlebitis (ยา/สาร)</h3>${bars(cur.d.phCause, 'h', 'ยังไม่มีการบันทึกสาเหตุ')}`
      + `<h3 class="st-h">⏰ เคสเกิดใหม่แยกตามเวร <small>(เวลาที่พบ ไม่ใช่เวลาที่เกิด)</small></h3><div class="st-g2"><div class="st-sub">PI</div><div class="st-sub">Phlebitis</div></div><div class="st-g2"><div>${SHIFTS.map((s, i) => `<div class="st-b"><span class="st-l">${s[0]}</span><span class="st-t"><i class="p" style="width:${Math.max(cur.shiftPi[i] ? 6 : 0, cur.shiftPi[i] * 100 / Math.max(1, ...cur.shiftPi))}%"></i></span><b>${cur.shiftPi[i]}</b></div>`).join('')}</div><div>${SHIFTS.map((s, i) => `<div class="st-b"><span class="st-l">${s[0]}</span><span class="st-t"><i class="h" style="width:${Math.max(cur.shiftPh[i] ? 6 : 0, cur.shiftPh[i] * 100 / Math.max(1, ...cur.shiftPh))}%"></i></span><b>${cur.shiftPh[i]}</b></div>`).join('')}</div></div>`
      + `<div class="st-g2"><div><h3 class="st-h">🩹 การรักษา PI</h3>${bars(cur.d.piTreat, 'p', 'ยังไม่มีการบันทึก')}</div><div><h3 class="st-h">🩹 การรักษา Phlebitis</h3>${bars(cur.d.phTreat, 'h', 'ยังไม่มีการบันทึก')}</div></div>`;
    h += REFS;
    return h;
  }
  return { analyze, html, summary, REFS, parsePI, parsePh };
})();
if (typeof module !== 'undefined') module.exports = PIS;
