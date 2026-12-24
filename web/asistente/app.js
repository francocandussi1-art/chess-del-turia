const $ = id => document.getElementById(id);
const guardar = (k, v) => localStorage.setItem('asistente.' + k, v);
const leer = k => localStorage.getItem('asistente.' + k) || '';
const REDIR = location.origin + location.pathname;
const PERMISOS = 'user-read-playback-state user-modify-playback-state';
let ocupado = false, pendiente = null;

function decir(texto, quien = 'claude') {
  const p = document.createElement('p');
  p.className = quien;
  p.textContent = texto;
  $('charla').append(p);
  p.scrollIntoView({ block: 'end' });
  // iOS puede ignorar la voz si la página se abrió sin tocar nada; el texto queda siempre.
  if (quien === 'claude' && $('voz').checked && window.speechSynthesis) {
    const u = new SpeechSynthesisUtterance(texto);
    u.lang = 'es-AR';
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }
}

/* ---------- Spotify: inicio de sesión (PKCE, sin clave secreta) ---------- */
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const azar = () => b64(crypto.getRandomValues(new Uint8Array(48)));

async function conectarSpotify() {
  const id = $('cliente').value.trim();
  if (!/^[0-9a-f]{32}$/i.test(id)) return decir('Revisá el Client ID de Spotify: son 32 letras y números.', 'error');
  guardar('cliente', id);
  const verificador = azar(), estado = azar();
  guardar('verificador', verificador); guardar('estado', estado);
  const reto = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verificador)));
  location.href = 'https://accounts.spotify.com/authorize?' + new URLSearchParams({
    client_id: id, response_type: 'code', redirect_uri: REDIR, scope: PERMISOS,
    state: estado, code_challenge_method: 'S256', code_challenge: reto });
}
async function pedirLlave(datos) {
  const r = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', body: new URLSearchParams({ client_id: leer('cliente'), ...datos }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    if (j.error === 'invalid_grant') localStorage.removeItem('asistente.renovar');
    throw new Error('Spotify no aceptó la conexión. Tocá Ajustes y conectalo de nuevo.');
  }
  guardar('llave', j.access_token);
  guardar('vence', Date.now() + (j.expires_in - 60) * 1000);
  if (j.refresh_token) guardar('renovar', j.refresh_token);
}
async function volverDeSpotify() {
  const q = new URLSearchParams(location.search);
  if (!q.has('code') && !q.has('error')) return;
  history.replaceState(null, '', REDIR);
  if (q.has('error') || !leer('estado') || q.get('state') !== leer('estado')) return decir('No se completó la conexión con Spotify. Probá otra vez.', 'error');
  await pedirLlave({ grant_type: 'authorization_code', code: q.get('code'), redirect_uri: REDIR, code_verifier: leer('verificador') });
  localStorage.removeItem('asistente.estado'); localStorage.removeItem('asistente.verificador');
  decir('Spotify quedó conectado. Probá: "Poné Qué locura".');
}
async function spotify(metodo, ruta, cuerpo, repetir = true) {
  if (!leer('renovar')) throw new Error('Falta conectar Spotify. Abrí Ajustes.');
  if (Date.now() > Number(leer('vence'))) await pedirLlave({ grant_type: 'refresh_token', refresh_token: leer('renovar') });
  const r = await fetch('https://api.spotify.com/v1' + ruta, {
    method: metodo,
    headers: { Authorization: 'Bearer ' + leer('llave'), ...(cuerpo && { 'Content-Type': 'application/json' }) },
    body: cuerpo && JSON.stringify(cuerpo) });
  if (r.status === 401 && repetir) { guardar('vence', 0); return spotify(metodo, ruta, cuerpo, false); }
  const j = await r.json().catch(() => null); // algunas respuestas correctas vienen vacías
  if (!r.ok) {
    const e = new Error(j?.error?.reason === 'PREMIUM_REQUIRED' ? 'Spotify solo permite esto con una cuenta Premium.'
      : r.status === 429 ? 'Spotify pide esperar un momento. Probá en unos segundos.'
      : 'Spotify respondió: ' + (j?.error?.message || 'error ' + r.status));
    e.sinEquipo = r.status === 404 && j?.error?.reason === 'NO_ACTIVE_DEVICE';
    throw e;
  }
  return j;
}

/* ---------- Spotify: música ---------- */
async function equipo() {
  const lista = ((await spotify('GET', '/me/player/devices'))?.devices || []).filter(d => d.id && !d.is_restricted);
  return lista.find(d => d.is_active) || lista.find(d => d.type === 'Smartphone') || lista[0];
}
async function buscar(que, clase) {
  const j = await spotify('GET', '/search?' + new URLSearchParams({ q: que, type: clase, limit: 5 }));
  return (j?.[clase + 's']?.items || []).find(Boolean);
}
async function poner(que, clase = 'track') {
  const x = await buscar(que, clase);
  if (!x) return `No encontré "${que}" en Spotify.`;
  const nombre = clase === 'track' ? `${x.name}, de ${x.artists.map(a => a.name).join(' y ')}` : x.name;
  // Una canción se abre dentro de su disco, para que siga sonando música al terminar.
  const cuerpo = clase === 'track' ? { context_uri: x.album.uri, offset: { uri: x.uri } } : { context_uri: x.uri };
  const d = await equipo();
  if (d) {
    try {
      await spotify('PUT', '/me/player/play?device_id=' + encodeURIComponent(d.id), cuerpo);
      return `Suena ${nombre}.`;
    } catch (e) { if (!e.sinEquipo) throw e; }
  }
  pendiente = { cuerpo, nombre, hasta: Date.now() + 120000 };
  $('abrir').href = x.uri;
  $('abrir').hidden = false;
  return `Encontré ${nombre}, pero Spotify está cerrado. Abrilo y volvé acá: la pongo sola.`;
}
async function reintentar() {
  if (!pendiente || document.hidden) return;
  if (Date.now() > pendiente.hasta) { pendiente = null; $('abrir').hidden = true; return; }
  const p = pendiente;
  pendiente = null; // evita ponerla dos veces
  try {
    const d = await equipo();
    if (!d) { pendiente = p; return; }
    await spotify('PUT', '/me/player/play?device_id=' + encodeURIComponent(d.id), p.cuerpo);
    $('abrir').hidden = true;
    decir(`Suena ${p.nombre}.`);
  } catch (e) { decir(e.message, 'error'); }
}
async function controlar(accion) {
  const [metodo, ruta, dicho] = {
    pausa: ['PUT', 'pause', 'Pausado.'], seguir: ['PUT', 'play', 'Dale, sigue la música.'],
    siguiente: ['POST', 'next', 'Siguiente.'], anterior: ['POST', 'previous', 'Vuelvo a la anterior.'] }[accion];
  const d = await equipo();
  if (!d) return 'Spotify está cerrado. Abrilo una vez y pedímelo de nuevo.';
  await spotify(metodo, `/me/player/${ruta}?device_id=` + encodeURIComponent(d.id));
  return dicho;
}

/* ---------- Claude ---------- */
const SISTEMA = `Sos Claude, un asistente de voz en el iPhone de quien te habla. Respondé en español rioplatense, en una a tres frases habladas, sin listas ni formato.
El texto viene de un dictado y puede tener errores: interpretá lo más probable.
Para poner música usá poner_musica, y si el pedido es vago elegí vos algo concreto que exista. Para pausar, seguir o cambiar usá controlar_musica.
No podés poner alarmas, llamar ni manejar otras apps: para eso, decile que se lo pida a Siri. No digas que hiciste algo si la herramienta no lo confirmó.`;
const esquema = p => ({ type: 'object', properties: p, required: Object.keys(p), additionalProperties: false });
const HERRAMIENTAS = [
  { name: 'poner_musica', description: 'Busca en Spotify y reproduce el primer resultado.', strict: true, input_schema: esquema({
    que: { type: 'string', description: 'Qué buscar: título y artista, o nombre del artista, disco o playlist.' },
    clase: { type: 'string', enum: ['track', 'artist', 'album', 'playlist'] } }) },
  { name: 'controlar_musica', description: 'Controla lo que suena en Spotify.', strict: true, input_schema: esquema({
    accion: { type: 'string', enum: ['pausa', 'seguir', 'siguiente', 'anterior'] } }) }];
let historia = [];

async function llamarClaude(mensajes) {
  const modelo = $('modelo').value;
  const opus = modelo.includes('opus');
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': leer('clave'), 'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
      ...(opus && { 'anthropic-beta': 'server-side-fallback-2026-07-01' }) },
    body: JSON.stringify({ model: modelo, max_tokens: 4000, output_config: { effort: 'low' }, system: SISTEMA,
      tools: HERRAMIENTAS, messages: mensajes, ...(opus && { fallbacks: 'default' }) }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(r.status === 401 ? 'La clave de Claude no es válida. Revisala en Ajustes.'
    : r.status === 429 || r.status === 529 ? 'Claude está ocupado. Probá en unos segundos.'
    : 'Claude respondió: ' + (j.error?.message || 'error ' + r.status));
  return j;
}
async function preguntar(texto) {
  if (historia.length > 30) historia = [];
  const mensajes = [...historia, { role: 'user', content: texto }];
  for (let i = 0; i < 5; i++) {
    const r = await llamarClaude(mensajes);
    if (r.stop_reason === 'refusal') return 'Con eso no te puedo ayudar.';
    if (r.stop_reason !== 'tool_use' && r.stop_reason !== 'end_turn') return 'La respuesta quedó cortada. Pedímelo de nuevo.';
    mensajes.push({ role: 'assistant', content: r.content });
    if (r.stop_reason === 'end_turn') {
      historia = mensajes;
      return r.content.filter(b => b.type === 'text').map(b => b.text).join(' ').trim() || 'Listo.';
    }
    const resultados = [];
    for (const b of r.content.filter(b => b.type === 'tool_use')) {
      let content, is_error = false;
      try { content = b.name === 'poner_musica' ? await poner(b.input.que, b.input.clase) : await controlar(b.input.accion); }
      catch (e) { content = e.message; is_error = true; }
      resultados.push({ type: 'tool_result', tool_use_id: b.id, content, is_error });
    }
    mensajes.push({ role: 'user', content: resultados });
  }
  return 'No pude terminar el pedido. Probá decirlo de otra forma.';
}

/* ---------- Pedidos ---------- */
async function atender(texto) {
  texto = texto.trim().slice(0, 1000);
  if (!texto || ocupado) return;
  ocupado = true;
  pendiente = null; $('abrir').hidden = true;
  document.body.classList.add('pensando');
  decir(texto, 'yo');
  try {
    const p = entender(texto);
    if (p?.tipo === 'control') decir(await controlar(p.accion));
    else if (p?.tipo === 'poner') decir(await poner(p.que, p.clase));
    else if (p?.tipo === 'telefono') decir('Eso lo maneja el iPhone: pedíselo a Siri.');
    else if (leer('clave')) decir(await preguntar(texto));
    else decir('Para eso falta la clave de Claude, en Ajustes. Sin ella puedo poner canciones, artistas, discos y playlists.');
  } catch (e) {
    decir(e instanceof TypeError ? 'No hay conexión. Probá de nuevo.' : e.message, 'error');
  } finally {
    ocupado = false;
    document.body.classList.remove('pensando');
  }
}
// El atajo del iPhone abre la página con #q=lo-que-dijiste
function leerPedido() {
  const m = location.hash.match(/^#q=(.*)$/s);
  if (!m) return;
  history.replaceState(null, '', REDIR);
  let q = m[1];
  try { q = decodeURIComponent(q.replace(/\+/g, ' ')); } catch { /* vino sin codificar */ }
  atender(q);
}

/* ---------- Pantalla ---------- */
const Oido = window.SpeechRecognition || window.webkitSpeechRecognition;
if (!Oido) $('hablar').hidden = true;
$('hablar').onclick = () => {
  const o = new Oido();
  o.lang = 'es-AR';
  o.onstart = () => $('hablar').classList.add('oyendo');
  o.onend = () => $('hablar').classList.remove('oyendo');
  o.onerror = () => decir('No te escuché. Tocá de nuevo o escribilo.', 'error');
  o.onresult = e => atender(e.results[0][0].transcript);
  o.start();
};
$('escribir').onsubmit = e => { e.preventDefault(); const t = $('texto').value; $('texto').value = ''; atender(t); };
$('conectar').onclick = () => conectarSpotify().catch(e => decir(e.message, 'error'));
$('guardarClave').onclick = () => { guardar('clave', $('clave').value.trim()); $('clave').value = ''; pintar(); };
$('borrar').onclick = () => { Object.keys(localStorage).filter(k => k.startsWith('asistente.')).forEach(k => localStorage.removeItem(k)); location.reload(); };
$('modelo').onchange = () => { guardar('modelo', $('modelo').value); historia = []; };
$('voz').onchange = () => guardar('voz', $('voz').checked ? '1' : '0');
function pintar() {
  $('redir').textContent = REDIR;
  $('direccion').textContent = REDIR + '#q=';
  $('cliente').value = leer('cliente');
  $('modelo').value = leer('modelo') || 'claude-opus-5-6';
  $('voz').checked = leer('voz') !== '0';
  $('estadoSpotify').textContent = leer('renovar') ? 'Conectado' : 'Sin conectar';
  $('estadoClave').textContent = leer('clave') ? 'Guardada en este iPhone' : 'Opcional';
}
document.addEventListener('visibilitychange', reintentar);
setInterval(reintentar, 3000);
addEventListener('hashchange', leerPedido);
(async () => {
  pintar();
  try { await volverDeSpotify(); } catch (e) { decir(e.message, 'error'); }
  pintar();
  $('ajustes').open = !leer('renovar');
  leerPedido();
})();
