// Carga datos/semanas.json en la colección "weeks" de Firestore.
// Crea las semanas nuevas. Una semana que ya existe solo se actualiza si nadie
// la ha cambiado desde la app desde la última carga.
const admin = require('firebase-admin');
const fs = require('fs');
admin.initializeApp({ credential: admin.credential.applicationDefault(), projectId: process.env.PROJECT || 'ches-del-turia' });
const db = admin.firestore();
const KEYS = ['inicio', 'titulo', 'objetivo', 'partido', 'sesiones'];
const pick = o => JSON.stringify(Object.fromEntries(KEYS.map(k => [k, o[k] ?? null])));
(async () => {
  const { semanas } = JSON.parse(fs.readFileSync('datos/semanas.json', 'utf8'));
  for (const w of semanas) {
    const ref = db.doc('weeks/' + w.inicio);
    const old = await ref.get();
    const src = pick(w);
    if (old.exists) {
      const o = old.data();
      if (o._src === src) { console.log('sin cambios', w.inicio); continue; }
      if (!o._src || pick(o) !== o._src) { console.log('no se toca (cambiada desde la app)', w.inicio); continue; }
    }
    await ref.set({ ...JSON.parse(src), _src: src, actualizado: Date.now(),
      cambio: old.exists ? 'Ha cambiado el plan de la semana' : 'Nuevo entrenamiento: ' + (w.titulo || w.inicio) });
    console.log(old.exists ? 'actualizada' : 'creada', w.inicio);
  }
})().catch(e => { console.error(e.message); process.exit(1); });
