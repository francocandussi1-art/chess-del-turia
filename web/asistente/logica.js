// Entiende los pedidos de música simples sin gastar en Claude.
// Devuelve {tipo:'poner',que,clase} | {tipo:'control',accion} | {tipo:'telefono'} | null (null = que lo piense Claude).
function entender(texto) {
  const t = texto.trim()
    .replace(/^[¿¡\s]+|[.!?\s]+$/g, '')
    .replace(/^(oye|hey|ey|hola|che)\s+(claude|claudio|clau|cloud)[\s,.:]*/i, '')
    .trim();
  if (/^(pausa|paus[aá](la|lo)?|par[aá](la|lo)?|det[eé]n(la|lo)?|par[aá] la m[uú]sica|pausa la m[uú]sica|quita la m[uú]sica|sac[aá] la m[uú]sica)$/i.test(t)) return { tipo: 'control', accion: 'pausa' };
  if (/^(sigue|segu[ií]|contin[uú]a|continu[aá]|reanuda|dale play|play|(pon|pon[eé]|ponme|poneme|reproduce) m[uú]sica)$/i.test(t)) return { tipo: 'control', accion: 'seguir' };
  if (/^((pon|pon[eé]|pas[aá]|pasa a)\s+)?(la\s+)?(siguiente|pr[oó]xima)(\s+canci[oó]n)?$|^(cambi[aá]|salt[aá])( (la|de) canci[oó]n)?$/i.test(t)) return { tipo: 'control', accion: 'siguiente' };
  if (/^((pon|pon[eé]|volv[eé] a)\s+)?(la\s+)?anterior(\s+canci[oó]n)?$/i.test(t)) return { tipo: 'control', accion: 'anterior' };

  const m = t.match(/^(?:me\s+)?(?:pon(?:e|é|me|eme|éme|er|gas)?|pones|reproduc(?:e|í|ime|eme)|toca(?:me)?|tocá|quiero (?:escuchar|o[ií]r))\s+(.+)$/i);
  if (!m) return null;
  let que = m[1].replace(/\s+(en|de|por)\s+spotify$/i, '').trim();
  if (/^(una?\s+|el\s+|la\s+)?(alarma|temporizador|timer|recordatorio|despertador|modo|volumen|brillo|linterna|luz|luces)\b/i.test(que)) return { tipo: 'telefono' };
  let clase = 'track', r;
  if ((r = que.match(/^(?:algo|m[uú]sica|canciones|temas|una canci[oó]n|un tema|cualquier (?:canci[oó]n|tema))\s+de\s+(.+)$/i))) { clase = 'artist'; que = r[1]; }
  else if ((r = que.match(/^(?:(?:la|una|mi)\s+)?(?:playlist|lista)(?:\s+de)?\s+(.+)$/i))) { clase = 'playlist'; que = r[1]; }
  else if ((r = que.match(/^(?:el\s+)?(?:disco|[aá]lbum)\s+(.+)$/i))) { clase = 'album'; que = r[1]; }
  else que = que.replace(/^(?:la|una)\s+canci[oó]n\s+|^(?:el|un)\s+tema\s+/i, '');
  // Pedidos vagos ("algo tranquilo"): mejor que elija Claude.
  if (/^(algo|una? canci[oó]n|un tema|m[uú]sica|cualquier)\b/i.test(que)) return { tipo: 'vago', que };
  return { tipo: 'poner', que, clase };
}
if (typeof module !== 'undefined') module.exports = { entender };
