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
  #cam video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  #cam .cadre { position: absolute; left: 9%; right: 9%; top: 12%; bottom: 24%; border-radius: 22px;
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
  #cam .flash.on { opacity: .85; transition: none; }`;
  document.head.appendChild(css);

  const cam = document.createElement('div');
  cam.id = 'cam';
  cam.innerHTML = '<video playsinline muted autoplay></video><div class="cadre"></div>'
    + '<div class="aide">Place le reçu dans le cadre</div><div class="flash"></div>'
    + '<div class="barre"><button class="petit" id="camFermer" aria-label="Fermer">✕</button>'
    + '<button class="declencheur" id="camPhoto" aria-label="Prendre la photo"></button>'
    + '<button class="petit" id="camGalerie">Galerie</button></div>'
    + '<input id="camFichier" type="file" accept="image/*" hidden>';
  document.body.appendChild(cam);
  const video = cam.querySelector('video');
  let flux = null;

  function fermer() {
    cam.classList.remove('ouvert');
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
  async function ouvrir() {
    cam.classList.add('ouvert');
    try {
      flux = await navigator.mediaDevices.getUserMedia({ audio: false, video: {
        facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } } });
      video.srcObject = flux;
      const piste = flux.getVideoTracks()[0];
      try { await piste.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }); } catch (e) {}
    } catch (e) {
      fermer();
      // Pas d'accès à la caméra : on revient à l'appareil photo du téléphone.
      $('detail').textContent = 'Autorise la caméra pour Reçus dans les réglages du téléphone.';
      $('photo').click();
    }
  }
  async function photographier() {
    if (!flux) return;
    const fl = cam.querySelector('.flash');
    fl.classList.add('on'); setTimeout(() => fl.classList.remove('on'), 60);
    if (navigator.vibrate) navigator.vibrate(30);
    let blob = null;
    const piste = flux.getVideoTracks()[0];
    try { if (window.ImageCapture) blob = await new ImageCapture(piste).takePhoto(); } catch (e) { blob = null; }
    if (!blob) {
      const c = document.createElement('canvas');
      c.width = video.videoWidth; c.height = video.videoHeight;
      c.getContext('2d').drawImage(video, 0, 0);
      blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.92));
    }
    fermer();
    envoyer(new File([blob], 'recu.jpg', { type: blob.type || 'image/jpeg' }));
  }

  $('camPhoto').addEventListener('click', photographier);
  $('camFermer').addEventListener('click', fermer);
  $('camGalerie').addEventListener('click', () => $('camFichier').click());
  $('camFichier').addEventListener('change', ev => {
    const f = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (f) { fermer(); envoyer(f); }
  });
  // Le gros bouton de l'accueil ouvre la caméra intégrée au lieu de celle du téléphone.
  $('bouton').addEventListener('click', ev => {
    if (document.body.classList.contains('sans-lien')) return;
    ev.preventDefault();
    ouvrir();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && flux) fermer(); });
})();
