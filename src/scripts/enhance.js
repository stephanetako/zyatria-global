/* ==========================================================================
   ZyatrIA Global — Améliorations de comportement (optionnel mais recommandé)
   Installation : <script src="/enhance.js" defer></script>
   Rôle : injecter un vrai menu mobile. Le CSS d'origine empile les 6 liens
   sous le logo dans un header position:sticky, ce qui laisse ~380 px de barre
   fixe sur un téléphone. Aucun JavaScript de navigation n'existe aujourd'hui.
   ========================================================================== */
(function () {
  'use strict';

  function initMobileNav() {
    var header = document.querySelector('.zx-header');
    var nav = header && header.querySelector('.zx-nav');
    if (!nav || nav.querySelector('.zx-burger')) return;

    var burger = document.createElement('button');
    burger.type = 'button';
    burger.className = 'zx-burger';
    burger.setAttribute('aria-label', 'Ouvrir le menu');
    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-controls', 'zx-nav-links');
    burger.innerHTML = '<span></span><span></span><span></span>';

    // On place le burger à côté du CTA (et pas en 3e position de la nav),
    // pour garder logo à gauche / actions à droite sur mobile.
    var rightSlot = nav.querySelector('.zx-nav-right');
    (rightSlot || nav).appendChild(burger);

    var links = nav.querySelector('.zx-nav-links');
    if (links && !links.id) links.id = 'zx-nav-links';

    function setOpen(open) {
      header.classList.toggle('zx-nav-open', open);
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      burger.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
    }

    burger.addEventListener('click', function (e) {
      e.stopPropagation();
      setOpen(!header.classList.contains('zx-nav-open'));
    });

    if (links) {
      links.addEventListener('click', function (e) {
        if (e.target.closest('a')) setOpen(false);
      });
    }

    document.addEventListener('click', function (e) {
      if (!header.contains(e.target)) setOpen(false);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') setOpen(false);
    });

    // Menu refermé si on repasse en desktop pendant qu'il était ouvert.
    var mq = window.matchMedia('(min-width: 901px)');
    var onMq = function () { if (mq.matches) setOpen(false); };
    if (mq.addEventListener) mq.addEventListener('change', onMq);
    else if (mq.addListener) mq.addListener(onMq);
  }

  // Note : le décalage des ancres sous le header sticky est traité en CSS
  // (section[id] { scroll-margin-top: 96px }), car le site utilise déjà
  // scrollIntoView(), qui respecte scroll-margin. Rien à faire en JS.

  function init() {
    initMobileNav();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

export {};
