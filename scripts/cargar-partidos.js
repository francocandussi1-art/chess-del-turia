// Carga datos/partidos.json en la colección "partidos" de Firestore.
// Solo rellena los datos del calendario: no toca convocatorias, resultados ni notas que ya existan.
const admin = require('firebase-admin');
const fs = require('fs');
admin.initializeApp({ credential: admin.credential.applicationDefault(), projectId: 'ches-del-turia' });
const db = admin.firestore();
(async () => {
  const { competicion, partidos } = JSON.parse(fs.readFileSync('datos/partidos.json', 'utf8'));
  const now = Date.now();
  for (const p of partidos) {
    const ref = db.doc('partidos/' + p.id);
    const old = await ref.get();
    const o = old.exists ? old.data() : {};
    const d = { rival: p.rival, tipo: 'Copa', fecha: p.fecha, hora: p.hora, local: p.local, lugar: p.lugar };
    const changed = Object.keys(d).some(k => o[k] !== d[k]);
    if (!changed) { console.log('sin cambios', p.id); continue; }
    const extra = old.exists ? {} : { cita: '', formacion: '4-3-3', nos: '', ellos: '', convocados: [], nota: `${competicion} · Jornada ${p.jornada}` };
    const vs = (p.local === '0' ? 'en ' : 'vs ') + p.rival;
    await ref.set({ ...d, ...extra, actualizado: now, cambio: old.exists ? `Cambios en el partido ${vs}` : 'Calendario de la Copa ACUDE cargado' }, { merge: true });
    console.log(old.exists ? 'actualizado' : 'creado', p.id);
  }
})().catch(e => { console.error(e.message); process.exit(1); });
