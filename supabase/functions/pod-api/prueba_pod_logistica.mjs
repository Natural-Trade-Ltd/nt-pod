// Prueba (16-dic): el chofer puede subir su POD aunque logística ya haya subido uno. Corre la función real con una base simulada.
// Uso: node supabase/functions/pod-api/prueba_pod_logistica.mjs → «TODO OK»
import fs from 'node:fs'; import { stripTypeScriptTypes } from 'node:module'; import { fileURLToPath } from 'node:url';
const src = fs.readFileSync(fileURLToPath(new URL('./index.ts', import.meta.url)), 'utf8').replace(/^import .*createClient.*$/m, '');
let T, h; const nuevo = () => { T = { pod_camion: [], pod_evento: [], pod_parcial: [], pod_rechazo: [] }; };
const tabla = (n) => { const f = []; let op = 'sel', val; const q = {
  select: () => q, eq: (k, v) => (f.push((r) => r[k] === v), q), or: () => (f.push((r) => r.parcial_n == null || r.parcial_n === 1), q), in: (k, v) => (f.push((r) => v.includes(r[k])), q),
  is: () => q, order: () => q, limit: () => q, insert: (v) => { T[n].push({ ...v }); return Promise.resolve({ error: null }); }, update: (v) => { op = 'upd'; val = v; return q; },
  maybeSingle: () => Promise.resolve({ data: T[n].filter((r) => f.every((g) => g(r))).map((r) => ({ ...r }))[0] || null }),
  then: (ok) => { const L = T[n].filter((r) => f.every((g) => g(r))); if (op === 'upd') L.forEach((r) => Object.assign(r, val)); ok({ data: L.map((r) => ({ ...r })), error: null }); } }; return q; };
const db = { from: tabla, storage: { from: () => ({ upload: async () => ({ error: null }) }) } };
new Function('createClient', 'Deno', stripTypeScriptTypes(src))(() => db, { env: { get: () => 'x' }, serve: (f) => { h = f; } });
let fallas = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) fallas++; console.log((ok ? 'OK  ' : 'FALLA ') + n + (ok ? '' : ` → ${JSON.stringify(a)} esperado ${JSON.stringify(b)}`)); };
const tk = 'abcdefghijklmnopqrstuvwxyz123', hace = (d) => new Date(Date.now() - d * 86400000).toISOString();
const cam = (o) => { nuevo(); T.pod_camion.push({ token: tk, entrega_id: 7, folio: 'CP-1', status: 'POD recibido', pod: true, pod_at: hace(0.1), cerrado: false, llegada: null, multi: false, ...o }); };
const post = async (accion, x) => { const r = await h(new Request('https://x/', { method: 'POST', body: JSON.stringify({ t: tk, accion, fotos: [{ base64: btoa('foto') }], ...x }) })); return [r.status, (T.pod_evento.at(-1) || {}).accion || null]; };
const get = async () => (await (await h(new Request('https://x/?t=' + tk))).json()).camion;
cam(); eq('POD de logística: la página lo dice', [(await get()).pod_logistica, (await get()).cerrado], [true, false]);
eq('POD de logística: el chofer manda «Entregué» → se agrega', await post('entrega'), [200, 'pod_extra']);
eq('… con su motivo', T.pod_evento[0].tipo, 'Carta Porte firmada (POD del transportista)');
eq('… y puede mandar más fotos', await post('pod_extra', { tipo: 'Otro' }), [200, 'pod_extra']);
eq('… fotos de llegada', await post('llegada'), [200, 'pod_extra']);
eq('… un incidente', await post('incidente', { tipo: 'Faltante' }), [200, 'incidente']);
eq('… el camión no cambia', [T.pod_camion[0].status, T.pod_camion[0].llegada], ['POD recibido', null]);
cam({ pod_at: hace(10) }); eq('POD de logística hace 10 días: sigue abierto', await post('entrega'), [200, 'pod_extra']);
cam({ pod_at: hace(16) }); eq('POD de logística hace 16 días: cerrado', await post('entrega'), [409, null]);
cam({ cerrado: true }); eq('camión Cerrado: no', await post('entrega'), [409, null]);
cam({ status: 'En destino', pod: false, pod_at: null }); eq('entrega normal: igual que antes', await post('entrega'), [200, 'entrega']);
eq('… POD del chofer: ya no es de logística', (await get()).pod_logistica, false);
eq('… vuelve a mandar «Entregué»: se agrega', await post('entrega'), [200, 'pod_extra']);
eq('… un incidente con ese link: se rechaza como antes', (await post('incidente'))[0], 409);
T.pod_camion[0].pod_at = hace(4); eq('… a los 4 días: cerrado como antes', (await post('pod_extra'))[0], 409);
cam({ status: 'Entregada', pod: false, pod_at: null }); eq('entregada sin POD: entrega normal como antes', await post('entrega'), [200, 'entrega']);
cam({ status: 'Asignada', pod: false, pod_at: null }); eq('sin entregar: fotos extra todavía no', (await post('pod_extra'))[0], 409);
console.log(fallas ? fallas + ' FALLAS' : 'TODO OK'); process.exit(fallas ? 1 : 0);
