// Carga datos/partidos.json en la colección "partidos" de Firestore.
// Nunca pisa lo que se haya cambiado desde la app: solo rellena campos vacíos
// o campos que siguen con el valor que puso el calendario anterior.
const admin = require('firebase-admin');
const fs = require('fs');
admin.initializeApp({ credential: admin.credential.applicationDefault(), projectId: 'ches-del-turia' });
const db = admin.firestore();
const KEYS = ['rival', 'tipo', 'fecha', 'hora', 'local', 'lugar'];
(async () => {
  const { competiciones } = JSON.parse(fs.readFileSync('datos/partidos.json', 'utf8'));
  const now = Date.now();
  for (const c of competiciones) for (const p of c.partidos) {
    const ref = db.doc('partidos/' + p.id);
    const old = await ref.get();
    const o = old.exists ? old.data() : {};
    const src = { ...p, tipo: c.tipo };
    const prev = o._src ? JSON.parse(o._src) : {};
    const d = {};
    for (const k of KEYS) if (src[k] && src[k] !== o[k] && (!o[k] || o[k] === prev[k])) d[k] = src[k];
    const vs = (src.local === '0' ? 'en ' : 'vs ') + src.rival;
    if (!old.exists) {
      Object.assign(d, { cita: '', formacion: '4-3-3', nos: '', ellos: '', convocados: [],
        nota: `${c.nombre} · Jornada ${p.jornada}`,
        cambio: `Calendario de ${c.tipo === 'Liga' ? 'la Liga' : 'la Copa'} ACUDE cargado` });
    } else if (Object.keys(d).length) d.cambio = `Cambios en el partido ${vs}`;
    if (!Object.keys(d).length && o._src === JSON.stringify(src)) { console.log('sin cambios', p.id); continue; }
    if (Object.keys(d).length) d.actualizado = now;
    await ref.set({ ...d, _src: JSON.stringify(src) }, { merge: true });
    console.log(old.exists ? 'actualizado' : 'creado', p.id, Object.keys(d).join(','));
  }
})().catch(e => { console.error(e.message); process.exit(1); });
