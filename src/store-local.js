// مخزن المتصفح: كل مشروع لوحده بأجزاؤه، وكل تعديل في الموديل بيتحفظ لوحده في مشروعه
const IX = 'fs-models', CUR = 'fs-cur', K = id => 'fs-m-' + id, PK = (id, k, y) => `fs-p-${id}|${k}|${y}`, get = k => { try { return localStorage.getItem(k); } catch { return null; } }, rd = k => { try { return JSON.parse(get(k) || 'null'); } catch { return null; } };
export function localStore(full) {
  const norm = x => ({ info: {}, parts: [], archived: false, mine: true, own: true, edit: true, original: false, ...x }), st = { kind: 'local', canAdd: true, items: (rd(IX) || []).filter(x => x && x.id && x.name).map(norm) }; let warned = 0;
  const put = (k, v) => { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); return true; } catch { if (Date.now() - warned > 60000) { warned = Date.now(); full(); } return false; } }, drop = k => { try { localStorage.removeItem(k); } catch { } };
  const save = () => put(IX, st.items), item = id => st.items.find(x => x.id === id), need = id => { const x = item(id); if (!x) throw { code: 'gone' }; return x; }, neu = () => 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at = (id, k, y) => k === 'sim' && y === 'main' ? K(id) : PK(id, k, y);
  const mark = (x, k, y, name = '') => { const p = x.parts.find(q => q.kind === k && q.key === y), now = Date.now(); x.at = now; if (p) { p.rev++; p.at = now; if (name) p.name = name; return p.rev; } x.parts.push({ kind: k, key: y, name, rev: 1, at: now }); return 1; };
  const write = (id, name, k, y, data, pn) => { let x = item(id); if (!x) st.items.unshift(x = norm({ id, name, at: Date.now() })); x.name = name; const ok = put(at(id, k, y), data); if (ok) mark(x, k, y, pn); save(); return ok; }, open = (x, key = 'main') => ({ id: x.id, key, name: x.name, info: x.info, edit: true, original: false, dirty: false });
  return Object.assign(st, {
    async refresh() { st.items = (rd(IX) || []).filter(x => x && x.id && x.name).map(norm).sort((a, b) => b.at - a.at); return st.items; },
    opened(D) { put(CUR, D.id || ''); }, flush() { }, clear() { },
    touch(D, q) { if (!D.id) D.id = neu(); D.name = q.name; D.edit = true; D.key = D.key || 'main'; if (write(D.id, q.name, 'sim', D.key, q.data)) D.dirty = false; D.info = item(D.id).info; put(CUR, D.id); },
    async get(id, key = 'main') { const x = need(id); return { data: rd(at(id, 'sim', key)), doc: open(x, key) }; },
    async save(D, q) { const id = D.id || neu(); if (!write(id, q.name, 'sim', D.key || 'main', q.data)) throw { code: 'big' }; return open(item(id), D.key); },
    async create({ name, info = {}, parts = [] }) { const id = neu(); st.items.unshift(norm({ id, name, info, at: Date.now() })); for (const p of parts) if (!write(id, name, p.kind, p.key || 'main', p.data, p.name)) { await st.remove(id); throw { code: 'big' }; } save(); return id; },
    async parts(id) { return need(id).parts.map(p => ({ ...p })); }, async part(id, k, y = 'main') { const x = need(id), p = x.parts.find(q => q.kind === k && q.key === y), d = p && rd(at(id, k, y)); return d == null ? null : { data: d, rev: p.rev }; },
    async put(id, k, y, data, name) { const x = need(id); if (!write(id, x.name, k, y, data, name)) throw { code: 'big' }; return x.parts.find(q => q.kind === k && q.key === y).rev; }, async drop(id, k, y) { const x = need(id); drop(at(id, k, y)); x.parts = x.parts.filter(q => !(q.kind === k && q.key === y)); save(); },
    async meta(id, name, info) { const x = need(id); x.name = name; x.info = info; if (!save()) throw { code: 'big' }; }, async archive(id, on) { need(id).archived = on; save(); },
    async copy(id, name) { const x = need(id), L = []; for (const p of x.parts) L.push({ ...p, data: rd(at(id, p.kind, p.key)) }); return st.create({ name, info: { ...x.info }, parts: L.filter(p => p.data != null) }); },
    async remove(id) { const x = item(id); if (x) for (const p of x.parts) drop(at(id, p.kind, p.key)); drop(K(id)); st.items = st.items.filter(y => y.id !== id); save(); },
    // آخر مشروع كان مفتوح. النسخ القديمة كانت بتحفظ موديل واحد، فبندخله القايمة مرة واحدة
    start(EX) {
      const x = item(get(CUR)), d = x && rd(K(x.id)); if (d) return { data: d, doc: open(x) };
      const m = rd('fs-model'); if (!m || rd('fs-moved') || !m.nodes || !m.nodes.length) return null; put('fs-moved', '1'); const e = EX.find(q => q[0] === m.id); if (e) { const s = q => JSON.stringify([q.nodes, q.links, q.settings]); try { if (s(e[1]()) === s(m)) return null; } catch { } }
      if (e) { m.from = e[0]; m.name = `${m.name} (نسختي)`; } m.id = 'own'; const D = { id: null, edit: true }, q = { name: String(m.name || 'مشروع'), data: { app: 'factory-sim', model: m, scen: [] } }; st.touch(D, q); return { data: q.data, doc: D };
    },
  });
}
// أشكال المستخدم على الجهاز ده
const SK = 'fs-shapes'; export const localShapes = () => ({ async load() { return Object.entries(rd(SK) || {}); }, async save(id, s) { const o = rd(SK) || {}; if (s.gone) delete o[id]; else o[id] = s; try { localStorage.setItem(SK, JSON.stringify(o)); return true; } catch { return false; } } });
