const $ = id => document.getElementById(id);
const octeti = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
let info, cheie;

// Browserul din Facebook nu poate salva fișierul, așa că trimitem omul în Chrome.
if (/FBAN|FBAV|FB_IAB|Instagram/.test(navigator.userAgent)) {
  $('facebook').hidden = false;
  if (/Android/.test(navigator.userAgent)) {
    $('chrome').href = `intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;end`;
    $('chrome').hidden = false;
  }
}

async function ia(cale) {
  const r = await fetch(cale);
  if (!r.ok) throw new Error('retea');
  return r;
}

async function deschide(numar) {
  const date = await (await ia(`date/${numar}.bin?v=${encodeURIComponent(info.prefix)}`)).arrayBuffer();
  const iv = new Uint8Array(12);
  iv.set(octeti(info.prefix));
  new DataView(iv.buffer).setUint32(8, numar);
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv }, cheie, date);
}

$('poarta').onsubmit = async e => {
  e.preventDefault();
  const cod = $('cod').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  $('stare').textContent = 'Verific codul… / Checking the code…';
  $('intra').disabled = true;
  try {
    info = await (await ia('date/info.json?t=' + Date.now())).json();
    const baza = await crypto.subtle.importKey('raw', new TextEncoder().encode(cod), 'PBKDF2', false, ['deriveKey']);
    cheie = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: octeti(info.sare), iterations: info.iteratii }, baza, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    // Conținutul e scris de noi și autentificat prin AES-GCM, deci poate fi pus ca HTML.
    $('continut').innerHTML = new TextDecoder().decode(await deschide(0));
    $('intrare').hidden = true;
    $('continut').hidden = false;
    $('descarca').onclick = descarca;
    $('continut').querySelector('h1').focus();
    scrollTo(0, 0);
  } catch (err) {
    $('stare').textContent = err.name === 'OperationError'
      ? 'Codul nu este corect. Copiază-l din postarea pentru abonați. / Wrong code. Copy it from the subscriber-only post.'
      : 'Pagina nu s-a putut încărca. Verifică internetul și încearcă din nou. / The page could not load. Check your connection and try again.';
  }
  $('intra').disabled = false;
};

async function descarca() {
  const buton = $('descarca'), bara = $('bara'), text = $('progres');
  buton.disabled = true;
  bara.hidden = false;
  bara.max = info.bucati;
  try {
    // shortcut: tot fișierul trece prin browser înainte de salvare; de schimbat dacă pică pe telefoane slabe.
    const parti = [];
    for (let i = 1; i <= info.bucati; i++) {
      parti.push(new Blob([await deschide(i)]));
      bara.value = i;
      text.textContent = `Se descarcă: ${Math.round((i / info.bucati) * 100)}%. Nu închide pagina. / Downloading, keep this page open.`;
    }
    const apk = new Blob(parti, { type: 'application/vnd.android.package-archive' });
    if (apk.size !== info.marime) throw new Error('marime');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(apk);
    a.download = 'Explorator-Romania.apk';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 600000);
    text.textContent = 'Gata. Deschide Explorator-Romania.apk din Descărcări. / Done. Open it from Downloads.';
  } catch {
    text.textContent = 'Descărcarea s-a oprit. Verifică internetul și spațiul liber, apoi încearcă din nou. / Download stopped. Check your connection and free space, then try again.';
  }
  buton.disabled = false;
}
