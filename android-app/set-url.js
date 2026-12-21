// Apunta la app Android a la web publicada, para que cada cambio de la web
// llegue a la app sin tener que volver a instalarla.
const fs = require('fs');
const url = process.argv[2];
if (!/^https:\/\//.test(url || '')) { console.error('Falta la URL https de la web'); process.exit(1); }
const cfg = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8'));
cfg.server = { url, cleartext: false, androidScheme: 'https' };
fs.writeFileSync('capacitor.config.json', JSON.stringify(cfg, null, 2));
console.log('App Android -> ' + url);
