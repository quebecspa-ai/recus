// Appareil photo intégré à l'app (Android). Sur Android, l'app installée redémarre souvent
// au retour de l'appareil photo du téléphone et la photo se perd : on photographie donc ici,
// sans quitter l'app. Sur iPhone, l'appareil photo du système fonctionne bien : on le garde.
(function () {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
              (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios || !(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) return;

  const $ = id => document.getElementById(id);
  const css = document.createElement('style');
  css.textContent = `
  #cam { position: fixed; inset: 0; z-index: 50; background: #000; display: none; flex-direction: column; }
  #cam.ouvert { display: flex; }
  #cam video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }
  #cam .point.cherche { opacity: 1; animation: camCherche .5s ease-in-out infinite alternate; }
  @keyframes camCherche { to { transform: scale(.8); } }
  #cam .cadre { position: absolute; left: 4%; right: 4%; top: 10%; bottom: 20%; border-radius: 18px;
                box-shadow: 0 0 0 9999px rgba(0,0,0,.28); border: 2px solid rgba(255,255,255,.75); pointer-events: none; }
  #cam .aide { position: absolute; top: calc(env(safe-area-inset-top) + 18px); left: 0; right: 0; text-align: center;
               color: #fff; font-size: 16px; text-shadow: 0 1px 4px rgba(0,0,0,.6); }
  #cam .barre { position: absolute; left: 0; right: 0; bottom: 0; padding: 18px 28px calc(env(safe-area-inset-bottom) + 26px);
                display: flex; align-items: center; justify-content: space-between; }
  #cam .declencheur { width: 82px; height: 82px; border-radius: 50%; border: 5px solid #fff; background: rgba(255,255,255,.25);
                      padding: 0; -webkit-tap-highlight-color: transparent; }
  #cam .declencheur::after { content: ""; display: block; margin: 5px; height: calc(100% - 10px); border-radius: 50%; background: #fff;
                             transition: transform .1s; }
  #cam .declencheur:active::after { transform: scale(.88); }
  #cam .petit { width: 64px; height: 64px; border-radius: 50%; border: 0; background: rgba(0,0,0,.45); color: #fff;
                font-size: 15px; font-family: inherit; }
  #cam .flash { position: absolute; inset: 0; background: #fff; opacity: 0; pointer-events: none; transition: opacity .25s; }
  #cam .flash.on { opacity: .85; transition: none; }
  #cam .haut { position: absolute; right: 16px; top: calc(env(safe-area-inset-top) + 52px); display: flex; gap: 10px; }
  #cam .haut .petit { width: auto; height: 44px; padding: 0 14px; border-radius: 22px; font-size: 14px; }
  #cam .haut .petit.on { background: #fbbf24; color: #000; }
  #cam .point { position: absolute; width: 74px; height: 74px; margin: -37px 0 0 -37px; border: 2px solid #fbbf24;
                border-radius: 12px; opacity: 0; pointer-events: none; transition: opacity .3s; }
  #cam .point.on { opacity: 1; }
  #camApercu { position: absolute; inset: 0; z-index: 2; background: #000; display: none; flex-direction: column; }
  #camApercu.on { display: flex; }
  #camApercu.verrou .bas { pointer-events: none; opacity: .45; }
  #cam.occupe .declencheur { opacity: .35; pointer-events: none; }
  #cam.occupe .aide { font-size: 20px; font-weight: 700; }
  #camApercu img { flex: 1; min-height: 0; width: 100%; object-fit: contain; }
  #camApercu .bas { padding: 16px 20px calc(env(safe-area-inset-bottom) + 22px); display: flex; flex-direction: column; gap: 12px;
                    background: linear-gradient(180deg, rgba(0,0,0,0), rgba(0,0,0,.85) 30%); }
  #camApercu .compte { color: #fff; text-align: center; font-size: 17px; }
  #camAnnuler { border: 0; border-radius: 18px; padding: 22px; font: inherit; font-size: 22px; font-weight: 800;
                background: #dc2626; color: #fff; }
  #camEnvoyer { border: 0; border-radius: 14px; padding: 14px; font: inherit; font-size: 16px; font-weight: 700;
                background: rgba(255,255,255,.18); color: #fff; }
  #camConsigne { border: 0; border-radius: 14px; padding: 16px; font: inherit; font-size: 18px; font-weight: 700;
                 background: #fbbf24; color: #000; }
  #camNote { display: none; gap: 10px; }
  #camApercu.note #camNote { display: flex; }
  #camApercu.note #camConsigne { display: none; }
  #camApercu.note #camEnvoyer { background: #047857; font-size: 21px; font-weight: 800; padding: 20px; order: 1; }
  #camApercu.note #camAnnuler { font-size: 16px; padding: 14px; order: 2; }
  #camNote textarea { flex: 1; min-width: 0; font: inherit; font-size: 18px; padding: 12px 14px; border-radius: 14px; border: 0;
                      resize: none; height: 78px; color: #111; -webkit-user-select: text; user-select: text; }
  #camMicro { width: 64px; flex: none; border: 0; border-radius: 50%; font-size: 28px; background: #fbbf24; }
  #camMicro.ecoute { animation: camEcoute 1s ease-in-out infinite; }
  @keyframes camEcoute { 50% { transform: scale(1.12); box-shadow: 0 0 0 10px rgba(251,191,36,.35); } }`;
  document.head.appendChild(css);

  const cam = document.createElement('div');
  cam.id = 'cam';
  cam.innerHTML = '<video playsinline muted autoplay></video><div class="cadre"></div>'
    + '<div class="aide">Tiens le téléphone à 10-20 cm · tout ce que tu vois sera sur la photo</div><div class="flash"></div><div class="point"></div>'
    + '<div class="haut"><button class="petit" id="camLampe" hidden aria-label="Lampe">🔦</button>'
    + '<button class="petit large" id="camSysteme">Appareil du téléphone</button></div>'
    + '<div class="barre"><button class="petit" id="camFermer" aria-label="Fermer">✕</button>'
    + '<button class="declencheur" id="camPhoto" aria-label="Prendre la photo"></button>'
    + '<button class="petit" id="camGalerie">Galerie</button></div>'
    + '<input id="camFichier" type="file" accept="image/*" hidden>'
    + '<div id="camApercu"><img alt=""><div class="bas"><div class="compte">Envoi dans <b>2</b> s</div>'
    + '<div id="camNote"><textarea id="camTexte" placeholder="Ex. : l’encre et le papier sont pour le bureau"></textarea>'
    + '<button id="camMicro" aria-label="Dicter">🎤</button></div>'
    + '<button id="camConsigne">📝 Consigne (ex. : articles pour le bureau)</button>'
    + '<button id="camAnnuler">Annuler · reprendre</button><button id="camEnvoyer">Envoyer maintenant</button></div></div>';
  document.body.appendChild(cam);
  const video = cam.querySelector('video');
  let flux = null;

  function fermer() {
    cam.classList.remove('ouvert'); lampe = false; $('camLampe').classList.remove('on');
    if (flux) { flux.getTracks().forEach(t => t.stop()); flux = null; }
    video.srcObject = null;
  }
  // Envoie le fichier dans le circuit habituel de l'app (comme si on l'avait choisi).
  function envoyer(fichier) {
    const dt = new DataTransfer();
    dt.items.add(fichier);
    const entree = $('photo');
    entree.files = dt.files;
    entree.dispatchEvent(new Event('change', { bubbles: true }));
  }
  const VIDEO = { width: { ideal: 4096 }, height: { ideal: 3072 } };
  // Objectif principal de l'arrière (pas le grand-angle, qui fait mal le point de près).
  async function objectifPrincipal() {
    try {
      const liste = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
      const arriere = liste.filter(d => /back|arri|rear|environment/i.test(d.label));
      const zero = arriere.find(d => /camera2? 0\b|camera 0\b/i.test(d.label));
      return (zero || arriere[0] || {}).deviceId || '';
    } catch (e) { return ''; }
  }
  function capacites(piste) { try { return piste.getCapabilities ? piste.getCapabilities() : {}; } catch (e) { return {}; } }
  async function regler(piste) {
    const cap = capacites(piste), avance = {};
    if ((cap.focusMode || []).indexOf('continuous') >= 0) avance.focusMode = 'continuous';
    if ((cap.exposureMode || []).indexOf('continuous') >= 0) avance.exposureMode = 'continuous';
    if ((cap.whiteBalanceMode || []).indexOf('continuous') >= 0) avance.whiteBalanceMode = 'continuous';
    // Pas de zoom (le x1,5 obligeait à monter le téléphone très haut).
    if (cap.zoom && cap.zoom.min <= 1) avance.zoom = Math.max(1, cap.zoom.min);
    try { await piste.applyConstraints({ advanced: [avance] }); } catch (e) {}
    $('camLampe').hidden = !cap.torch;
  }
  // Toucher l'écran : mise au point (et exposition) à cet endroit.
  // Zone de l'écran où l'image de la caméra est vraiment affichée (bandes noires exclues).
  function zoneImage() {
    const r = video.getBoundingClientRect(), vw = video.videoWidth || r.width, vh = video.videoHeight || r.height;
    const e = Math.min(r.width / vw, r.height / vh), w = vw * e, h = vh * e;
    return { left: r.left + (r.width - w) / 2, top: r.top + (r.height - h) / 2, width: w, height: h };
  }
  function ajusterCadre() {
    const z = zoneImage(), c = cam.querySelector('.cadre'), m = Math.min(z.width, z.height) * 0.03;
    Object.assign(c.style, { left: (z.left + m) + 'px', top: (z.top + m) + 'px', right: 'auto', bottom: 'auto',
                             width: (z.width - 2 * m) + 'px', height: (z.height - 2 * m) + 'px' });
  }
  video.addEventListener('loadedmetadata', ajusterCadre);
  window.addEventListener('resize', () => { if (cam.classList.contains('ouvert')) ajusterCadre(); });
  // Avant chaque photo : mise au point au centre, puis on attend qu'elle soit faite (comme l'appareil du téléphone).
  async function pointAvantPhoto(piste) {
    const cap = capacites(piste);
    if ((cap.focusMode || []).indexOf('single-shot') < 0) return new Promise(ok => setTimeout(ok, 250));
    const p = cam.querySelector('.point'), z = zoneImage();
    if (!dernierPoint || Date.now() - dernierPoint.quand > 4000) {
      p.style.left = (z.left + z.width / 2) + 'px'; p.style.top = (z.top + z.height / 2) + 'px';
    }
    p.classList.add('cherche');
    const poi = dernierPoint && Date.now() - dernierPoint.quand < 4000 ? dernierPoint.poi : { x: .5, y: .5 };
    try { await piste.applyConstraints({ advanced: [{ focusMode: 'single-shot', pointsOfInterest: [poi] }] }); } catch (e) {}
    await new Promise(ok => setTimeout(ok, 900));
    p.classList.remove('cherche');
  }
  let dernierPoint = null;
  async function fairePoint(x, y) {
    if (!flux) return;
    const piste = flux.getVideoTracks()[0], cap = capacites(piste);
    const p = cam.querySelector('.point');
    p.style.left = x + 'px'; p.style.top = y + 'px'; p.classList.add('on');
    setTimeout(() => p.classList.remove('on'), 900);
    const r = zoneImage(), avance = { pointsOfInterest: [{ x: Math.min(1, Math.max(0, (x - r.left) / r.width)),
                                                         y: Math.min(1, Math.max(0, (y - r.top) / r.height)) }] };
    dernierPoint = { quand: Date.now(), poi: avance.pointsOfInterest[0] };
    if ((cap.focusMode || []).indexOf('single-shot') >= 0) avance.focusMode = 'single-shot';
    try { await piste.applyConstraints({ advanced: [avance] }); } catch (e) {}
    if (avance.focusMode) setTimeout(() => { try { piste.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }); } catch (e) {} }, 1500);
  }
  async function ouvrir() {
    cam.classList.add('ouvert');
    try {
      let id = localStorage.getItem('recus-objectif') || '';
      try {
        flux = await navigator.mediaDevices.getUserMedia({ audio: false, video: Object.assign(
          id ? { deviceId: { exact: id } } : { facingMode: { ideal: 'environment' } }, VIDEO) });
      } catch (e) {
        flux = await navigator.mediaDevices.getUserMedia({ audio: false, video: Object.assign({ facingMode: { ideal: 'environment' } }, VIDEO) });
      }
      if (!id) {   // première fois : on passe à l'objectif principal s'il est différent
        const principal = await objectifPrincipal();
        const actuel = flux.getVideoTracks()[0].getSettings().deviceId;
        if (principal && principal !== actuel) {
          flux.getTracks().forEach(t => t.stop());
          flux = await navigator.mediaDevices.getUserMedia({ audio: false, video: Object.assign({ deviceId: { exact: principal } }, VIDEO) });
        }
        try { localStorage.setItem('recus-objectif', flux.getVideoTracks()[0].getSettings().deviceId || ''); } catch (e) {}
      }
      video.srcObject = flux;
      await regler(flux.getVideoTracks()[0]);
    } catch (e) {
      fermer();
      // Pas d'accès à la caméra : on revient à l'appareil photo du téléphone.
      $('detail').textContent = 'Autorise la caméra pour Reçus dans les réglages du téléphone.';
      $('photo').click();
    }
  }
  // Netteté d'une image : variance du laplacien au centre (plus c'est grand, plus c'est net).
  function nettete(c) {
    const L = 400, w = Math.min(L, c.width), h = Math.min(L, c.height);
    const t = document.createElement('canvas'); t.width = w; t.height = h;
    const x = t.getContext('2d');
    x.drawImage(c, (c.width - w * 2) / 2, (c.height - h * 2) / 2, w * 2, h * 2, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data, g = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) g[i] = d[4 * i] * .299 + d[4 * i + 1] * .587 + d[4 * i + 2] * .114;
    let s = 0, s2 = 0, n = 0;
    for (let y = 1; y < h - 1; y++) for (let k = 1; k < w - 1; k++) {
      const i = y * w + k, v = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w];
      s += v; s2 += v * v; n++;
    }
    return n ? s2 / n - (s / n) * (s / n) : 0;
  }
  // Un seul déclic = une seule photo. Le bouton s'éteint tout de suite (on voit que ça a marché),
  // et les touches suivantes sont ignorées tant que l'aperçu n'est pas affiché.
  let occupe = false;
  const AIDE = 'Tiens le téléphone à 10-20 cm · tout ce que tu vois sera sur la photo';
  async function photographier() {
    if (!flux || occupe) return;
    occupe = true;
    cam.classList.add('occupe'); cam.querySelector('.aide').textContent = '📸 Ne bouge pas…';
    try { await prendre(); } finally {
      occupe = false; cam.classList.remove('occupe'); cam.querySelector('.aide').textContent = AIDE;
    }
  }
  async function prendre() {
    await pointAvantPhoto(flux.getVideoTracks()[0]);
    if (!flux) return;
    const fl = cam.querySelector('.flash');
    fl.classList.add('on'); setTimeout(() => fl.classList.remove('on'), 60);
    if (navigator.vibrate) navigator.vibrate(30);
    let blob = null;
    const piste = flux.getVideoTracks()[0];
    // On garde l'image NETTE que l'on voit à l'écran : la meilleure de 4 images de la vidéo.
    // (takePhoto de Chrome sur Android rechange les réglages de la caméra au moment de la photo
    //  et perd souvent la mise au point : c'est ce qui donnait des fichiers flous.)
    if (video.videoWidth >= 1280 || video.videoHeight >= 1280) {
      let meilleure = null, note = -1;
      for (let i = 0; i < 4; i++) {
        if (i) await new Promise(ok => setTimeout(ok, 90));
        const c = document.createElement('canvas');
        c.width = video.videoWidth; c.height = video.videoHeight;
        c.getContext('2d').drawImage(video, 0, 0);
        const n = nettete(c);
        if (n > note) { note = n; meilleure = c; }
      }
      blob = await new Promise(ok => meilleure.toBlob(ok, 'image/jpeg', 0.93));
    } else {
      try {   // vidéo en basse résolution : vraie photo de l'appareil
        if (window.ImageCapture) {
          const ic = new ImageCapture(piste);
          let reglages = {};
          try { const pc = await ic.getPhotoCapabilities(); reglages = { imageWidth: pc.imageWidth.max, imageHeight: pc.imageHeight.max }; } catch (e) {}
          if (lampe) reglages.fillLightMode = 'flash';
          try { blob = await ic.takePhoto(reglages); } catch (e) { blob = await ic.takePhoto(); }
        }
      } catch (e) { blob = null; }
      if (!blob) {
        const c = document.createElement('canvas');
        c.width = video.videoWidth; c.height = video.videoHeight;
        c.getContext('2d').drawImage(video, 0, 0);
        blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.93));
      }
    }
    apercu(new File([blob], 'recu.jpg', { type: blob.type || 'image/jpeg' }));
  }
  // Aperçu 2 secondes (demande de F, 2026-12-07 ; avant 5 s) : on voit la photo, on peut l'annuler pour en reprendre une. Sinon elle part
  // et l'app revient à la page d'accueil.
  let minuterie = null, enAttente = null;
  function apercu(fichier) {
    enAttente = fichier;
    const a = $('camApercu'), img = a.querySelector('img'), b = a.querySelector('.compte b');
    if (img.src) URL.revokeObjectURL(img.src);
    img.src = URL.createObjectURL(fichier);
    a.classList.add('on', 'verrou'); a.classList.remove('note');
    // Les boutons de l'aperçu ne réagissent qu'après 0,9 s : un 2e toucher sur le déclencheur
    // ne doit pas tomber sur « Envoyer maintenant ».
    clearTimeout(apercu.verrou); apercu.verrou = setTimeout(() => a.classList.remove('verrou'), 900);
    $('camTexte').value = ''; $('camEnvoyer').textContent = 'Envoyer maintenant';
    a.querySelector('.compte').innerHTML = 'Envoi dans <b>2</b> s';
    let reste = 2; b.textContent = reste;
    clearInterval(minuterie);
    minuterie = setInterval(() => { reste--; a.querySelector('.compte b').textContent = reste; if (reste <= 0) partir(); }, 1000);
  }
  // Consigne pendant l'aperçu : le compte à rebours s'arrête, on dicte en regardant le reçu, puis Envoyer.
  let ecoute = null;
  function dicter() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition, t = $('camTexte');
    if (!SR) { t.focus(); return; }
    if (ecoute) { try { ecoute.stop(); } catch (e) {} return; }
    try {
      const r = ecoute = new SR(), avant = t.value ? t.value.trim() + ' ' : '';
      r.lang = 'fr-CA'; r.interimResults = true; r.maxAlternatives = 1;
      $('camMicro').classList.add('ecoute');
      r.onresult = ev => { t.value = avant + [...ev.results].map(x => x[0].transcript).join(' '); };
      r.onerror = () => { if (!t.value) t.focus(); };
      r.onend = () => { ecoute = null; $('camMicro').classList.remove('ecoute'); };
      r.start();
    } catch (e) { ecoute = null; t.focus(); }
  }
  $('camConsigne').addEventListener('click', () => {
    clearInterval(minuterie);
    const a = $('camApercu');
    a.classList.add('note');
    a.querySelector('.compte').textContent = 'Dis quels articles sont pour le bureau, puis touche Envoyer';
    $('camEnvoyer').textContent = 'Envoyer avec la consigne';
    dicter();
  });
  $('camMicro').addEventListener('click', dicter);
  function partir() {
    clearInterval(minuterie);
    const f = enAttente; enAttente = null;
    if (ecoute) { try { ecoute.stop(); } catch (e) {} }
    window.CONSIGNE_PHOTO = $('camApercu').classList.contains('note') ? $('camTexte').value.trim() : '';
    $('camApercu').classList.remove('on', 'note');
    fermer();
    pauseJusqua = Date.now() + 1500;   // un toucher de trop ne rouvre pas la caméra
    if (f) envoyer(f);
  }
  $('camEnvoyer').addEventListener('click', partir);
  $('camAnnuler').addEventListener('click', () => {
    clearInterval(minuterie); enAttente = null;
    if (ecoute) { try { ecoute.stop(); } catch (e) {} }
    $('camApercu').classList.remove('on', 'note');
    if (!flux) ouvrir();          // la caméra reste allumée pendant l'aperçu : on reprend tout de suite
  });

  let lampe = false;
  $('camLampe').addEventListener('click', async ev => {
    ev.stopPropagation();
    lampe = !lampe; ev.currentTarget.classList.toggle('on', lampe);
    try { await flux.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: lampe }] }); } catch (e) {}
  });
  // Appareil photo du téléphone, au choix (sur certains téléphones, l'app peut redémarrer au retour).
  $('camSysteme').addEventListener('click', ev => { ev.stopPropagation(); fermer(); $('photo').click(); });
  video.addEventListener('click', ev => fairePoint(ev.clientX, ev.clientY));
  $('camPhoto').addEventListener('click', photographier);
  $('camFermer').addEventListener('click', fermer);
  $('camGalerie').addEventListener('click', () => $('camFichier').click());
  $('camFichier').addEventListener('change', ev => {
    const f = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (f) { fermer(); envoyer(f); }
  });
  // Le gros bouton de l'accueil ouvre la caméra intégrée au lieu de celle du téléphone.
  let pauseJusqua = 0;
  $('bouton').addEventListener('click', ev => {
    if (document.body.classList.contains('sans-lien')) return;
    ev.preventDefault();
    if (Date.now() < pauseJusqua || cam.classList.contains('ouvert')) return;
    ouvrir();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    if (enAttente) partir();      // l'app passe en arrière-plan pendant l'aperçu : on envoie la photo
    else if (flux) fermer();
  });
})();
