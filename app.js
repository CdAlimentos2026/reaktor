(() => {
  'use strict';

  /* =========================================================
     CONFIG
     ========================================================= */
  const UNIT_PRICE = null;   // precio por unidad: completar cuando esté definido (ej. 15)
  const CURRENCY = '$';
  const FREE_SHIP = null;    // monto mínimo para envío gratis (en ARS); vacío = no se muestra la barra
  const PACKS = {
    6: { label: 'Pack x6', units: 6, discount: 0 }, // 1,5 L
    8: { label: 'Pack x8', units: 8, discount: 0 }, // 500 ml
  };

  // Tienda Nube: completar con los links reales. Mientras estén vacíos, "Si sos consumidor" lleva al panel de compra.
  const TIENDANUBE_URL = '';      // tienda para consumidores
  const TIENDANUBE_PDV_URL = '';  // tienda o catálogo para puntos de venta

  const $ = (s) => document.querySelector(s);
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const HAS_PRICE = typeof UNIT_PRICE === 'number';
  const money = (n) => (HAS_PRICE ? `${CURRENCY} ${Math.round(n).toLocaleString('es-AR')}` : '—');
  const packPrice = (k) => (HAS_PRICE ? PACKS[k].units * UNIT_PRICE * (1 - PACKS[k].discount) : 0);

  /* =========================================================
     HERO ESTÁTICO + SECCIÓN DE COMPRA
     ========================================================= */
  const buySec = $('#comprar');
  const playing = false;
  const heroEnd = () => buySec.offsetTop; // a partir de acá ya se vio el panel de compra

  // links a "#comprar" → sección de compra (con tienda cargada, salen a Tiendanube)
  function goToBuy(e) {
    if (e.currentTarget.dataset.tn && TIENDANUBE_URL) return;
    e.preventDefault();
    closeCart();
    goToSection(buySec);
  }
  document.querySelectorAll('a[href="#comprar"]').forEach((a) => a.addEventListener('click', goToBuy));

  /* =========================================================
     BENEFITS: aparición al entrar en pantalla
     ========================================================= */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
  }, { threshold: 0.25 });
  document.querySelectorAll('.benefit').forEach((el) => io.observe(el));

  /* =========================================================
     BUY BOX
     ========================================================= */
  let qty = 1;
  const qtyOut = $('#qty');
  const priceEl = $('#price');
  const priceUnit = $('#priceUnit');
  // cada formato se vende en un solo pack: 1,5 L x6 · 500 ml x8
  const selectedPack = () => { const f = document.querySelector('input[name="fmt"]:checked'); return f ? f.dataset.pack : '6'; };
  const selectedFmt = () => { const f = document.querySelector('input[name="fmt"]:checked'); return f ? f.value : ''; };
  // clave del carrito: "pack@formato" (ej. "6@1,5 L")
  const packOf = (key) => String(key).split('@')[0];
  const fmtOf = (key) => String(key).split('@')[1] || '';

  function renderPrice() {
    const k = selectedPack();
    priceEl.textContent = HAS_PRICE ? money(packPrice(k)) : 'Precio';
    if (!HAS_PRICE) { priceUnit.textContent = `${PACKS[k].label} · a definir`; return; }
    priceUnit.textContent = PACKS[k].units === 1
      ? 'por unidad'
      : `${PACKS[k].label} · ${money(packPrice(k) / PACKS[k].units)} c/u`;
  }
  document.querySelectorAll('input[name="fmt"]').forEach((r) => r.addEventListener('change', renderPrice));
  $('#qtyMinus').addEventListener('click', () => { qty = Math.max(1, qty - 1); qtyOut.textContent = qty; });
  // packs: hasta 10 por compra; para más, se coordina por WhatsApp
  const MAX_PACKS = 10;
  const qtyMax = () => MAX_PACKS;
  $('#qtyPlus').addEventListener('click', () => {
    if (qty >= qtyMax()) { toast('¿Más de 10 packs? Escribinos y lo coordinamos con vos.'); $('#bulkNote').classList.add('flash'); setTimeout(() => $('#bulkNote').classList.remove('flash'), 1600); return; }
    qty += 1; qtyOut.textContent = qty;
  });
  document.querySelectorAll('input[name="fmt"]').forEach((r) => r.addEventListener('change', () => { qty = Math.min(qty, qtyMax()); qtyOut.textContent = qty; }));
  renderPrice();

  /* =========================================================
     CART
     ========================================================= */
  const STORE_KEY = 'reaktor-cart';
  let cart = {};
  try { cart = JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (_) { cart = {}; }
  const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(cart)); } catch (_) {} };

  const drawer = $('#drawer');
  const list = $('#cartItems');

  function renderCart() {
    const keys = Object.keys(cart).filter((k) => cart[k] > 0 && PACKS[packOf(k)]);
    let subtotal = 0, units = 0;
    list.innerHTML = keys.map((k) => {
      const pk = packOf(k);
      const line = packPrice(pk) * cart[k];
      subtotal += line; units += cart[k];
      return `
        <li class="cart-item">
          <div class="thumb"><img src="bottle.webp" alt=""></div>
          <div>
            <h4><img class="rk" src="logo-reaktor-wordmark.png?v=1" alt="Reaktor"> Original ${fmtOf(k)}</h4>
            <p>${PACKS[pk].label} · ${money(packPrice(pk))}</p>
            <div class="mini-qty">
              <button data-act="dec" data-k="${k}" aria-label="Restar">−</button>
              <span>${cart[k]}</span>
              <button data-act="inc" data-k="${k}" aria-label="Sumar">+</button>
            </div>
          </div>
          <div>
            <div class="line-total">${money(line)}</div>
            <button class="remove" data-act="del" data-k="${k}">Quitar</button>
          </div>
        </li>`;
    }).join('');
    drawer.classList.toggle('empty', keys.length === 0);
    $('#cartCount').textContent = units;
    $('#subtotal').textContent = money(subtotal);
    const showShip = HAS_PRICE && typeof FREE_SHIP === 'number';
    document.querySelector('.ship-meter').hidden = !showShip;
    $('#shipMsg').hidden = !showShip;
    const missing = FREE_SHIP - subtotal;
    $('#shipFill').style.width = `${clamp(subtotal / FREE_SHIP) * 100}%`;
    $('#shipMsg').textContent = missing > 0
      ? `Te faltan ${money(missing)} para el envío gratis.`
      : '¡Tenés envío gratis! 🚚';
    $('#checkout').disabled = keys.length === 0;
    save();
  }

  list.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    const k = b.dataset.k;
    if (b.dataset.act === 'inc') cart[k] = (cart[k] || 0) + 1;
    if (b.dataset.act === 'dec') cart[k] = Math.max(0, (cart[k] || 0) - 1);
    if (b.dataset.act === 'del') cart[k] = 0;
    if (!cart[k]) delete cart[k];
    renderCart();
  });

  const toastEl = $('#toast');
  let toastT;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove('show'), 2400);
  }


  // Puntos de venta: pedido por pack (después va a la tienda de Tiendanube para puntos de venta)
  let pQty = 1;
  const pQtyOut = $('#pQty');
  if (pQtyOut) {
    $('#pQtyMinus').addEventListener('click', () => { pQty = Math.max(1, pQty - 1); pQtyOut.textContent = pQty; });
    $('#pQtyPlus').addEventListener('click', () => { pQty = Math.min(99, pQty + 1); pQtyOut.textContent = pQty; });
    $('#pdvAddBtn').addEventListener('click', () => {
      if (TIENDANUBE_PDV_URL) { window.open(TIENDANUBE_PDV_URL, '_blank', 'noopener'); return; }
      const p = document.querySelector('input[name="ppack"]:checked').value;
      const f = document.querySelector('input[name="pfmt"]:checked').value;
      const k = `${p}@${f}`;
      cart[k] = (cart[k] || 0) + pQty;
      renderCart();
      const btn = $('#cartOpen');
      btn.classList.remove('bump'); void btn.offsetWidth; btn.classList.add('bump');
      toast(`Agregaste ${pQty} × ${PACKS[p].label} ${f} al carrito`);
      pQty = 1; pQtyOut.textContent = pQty;
      setTimeout(openCart, 450);
    });
  }

  $('#addBtn').addEventListener('click', () => {
    const p = selectedPack();
    const k = `${p}@${selectedFmt()}`;
    cart[k] = (cart[k] || 0) + qty;
    renderCart();
    const btn = $('#cartOpen');
    btn.classList.remove('bump'); void btn.offsetWidth; btn.classList.add('bump');
    toast(`Agregaste ${qty} × ${PACKS[p].label} ${selectedFmt()} al carrito`);
    qty = 1; qtyOut.textContent = qty;
    setTimeout(openCart, 450);
  });

  function openCart() { document.body.classList.add('cart-open'); drawer.setAttribute('aria-hidden', 'false'); }
  function closeCart() { document.body.classList.remove('cart-open'); drawer.setAttribute('aria-hidden', 'true'); }
  $('#cartOpen').addEventListener('click', openCart);
  $('#cartClose').addEventListener('click', closeCart);
  $('#backdrop').addEventListener('click', closeCart);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeCart(); });
  $('#checkout').addEventListener('click', () => {
    if (TIENDANUBE_URL) { window.location.href = TIENDANUBE_URL; return; }
    toast('Checkout de demostración: falta el link de la tienda (Tiendanube).');
  });

  /* =========================================================
     SNAP SUAVE: al dejar de scrollear, la página se acomoda en la
     sección más cercana (nunca queda mitad y mitad). El hero no se toca.
     ========================================================= */
  const snapSections = () => [...document.querySelectorAll('.hero, .buy-sec, .split, .formula-sec, .history, .biz, .faq, .contact')];
  let snapT;
  // Snap por dirección: un scroll corto hacia abajo lleva a la sección siguiente,
  // uno hacia arriba a la anterior (no hace falta "empujar" media pantalla).
  let settledY = window.scrollY, snapUntil = 0, navigating = false;
  function softSnap() {
    // mientras se está deslizando hacia una sección, no re-evaluar (evita idas y vueltas)
    if (performance.now() < snapUntil && Math.abs(window.scrollY - settledY) > 3) return;
    if (navigating || playing || document.body.classList.contains('cart-open') || document.body.classList.contains('modal-open')) return;
    const y = window.scrollY, vh = window.innerHeight;
    const maxY = document.documentElement.scrollHeight - vh;
    // si una sección alta cubre toda la pantalla, el usuario está leyendo: no mover
    for (const el of snapSections()) {
      const top = el.offsetTop, bottom = top + el.offsetHeight;
      if (top <= y + 1 && bottom >= y + vh - 1) { settledY = y; return; }
    }
    // además del inicio de cada sección, las secciones largas tienen una parada en su final
    // (así no se saltea lo que hay al fondo, como el post de Instagram)
    const stops = [];
    snapSections().forEach((el) => {
      stops.push(el.offsetTop);
      if (el.offsetHeight > vh + 40) stops.push(el.offsetTop + el.offsetHeight - vh);
    });
    const targets = [0, ...stops, maxY].sort((p, q) => p - q);
    // si ya está justo al inicio de una sección (ej. llegó por un link del menú), queda ahí
    if (targets.some((t) => Math.abs(t - y) <= 3)) { settledY = y; return; }
    const moved = y - settledY;
    let goal = null;
    if (Math.abs(moved) > Math.min(70, vh * 0.08)) {
      // siguiente sección en la dirección del gesto
      // una parada por gesto, contando desde donde estaba (no se saltea nada)
      goal = moved > 0 ? targets.find((t) => t > settledY + 2) : [...targets].reverse().find((t) => t < settledY - 2);
      if (goal === undefined) goal = null;
    }
    if (goal === null) { // gesto mínimo: volver a la más cercana
      goal = targets.reduce((b, t) => (Math.abs(t - y) < Math.abs(b - y) ? t : b), targets[0]);
    }
    settledY = goal;
    if (Math.abs(goal - y) > 2) {
      snapUntil = performance.now() + 1400;
      window.scrollTo({ top: goal, behavior: 'smooth' });
    }
  }
  window.addEventListener('scroll', () => {
    clearTimeout(snapT);
    snapT = setTimeout(softSnap, 140);
  }, { passive: true });

  /* =========================================================
     MENÚ EN CELULAR (botón hamburguesa)
     ========================================================= */
  const menuBtn = $('#menuBtn');
  function setMenu(on) {
    document.body.classList.toggle('menu-open', on);
    if (menuBtn) { menuBtn.setAttribute('aria-expanded', on); menuBtn.setAttribute('aria-label', on ? 'Cerrar menú' : 'Abrir menú'); }
  }
  if (menuBtn) menuBtn.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
  document.addEventListener('click', (e) => { if (!e.target.closest('.nav')) setMenu(false); });
  // "Comprar online" (#comprar) también cierra el menú
  document.querySelectorAll('a[href="#comprar"], .nav .wa-link').forEach((a) => a.addEventListener('click', () => setMenu(false)));

  // "Si querés comprar": desplegable en compu, lista abierta en el menú del celular
  const navDrop = $('#navDrop'), navDropBtn = $('#navDropBtn');
  const setDrop = (on) => { navDrop.classList.toggle('open', on); navDropBtn.setAttribute('aria-expanded', on); };
  navDropBtn.addEventListener('click', (e) => { e.stopPropagation(); setDrop(!navDrop.classList.contains('open')); });
  document.addEventListener('click', (e) => { if (!e.target.closest('#navDrop')) setDrop(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setDrop(false); });
  navDrop.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setDrop(false)));

  // links a la tienda
  document.querySelectorAll('[data-tn]').forEach((a) => {
    const url = a.dataset.tn === 'pdv' ? TIENDANUBE_PDV_URL : TIENDANUBE_URL;
    if (url) { a.href = url; a.target = '_blank'; a.rel = 'noopener'; return; }
    if (a.dataset.tn === 'pdv') a.addEventListener('click', (e) => { e.preventDefault(); toast('El link a la tienda para puntos de venta está por confirmarse.'); });
  });

  /* =========================================================
     LINKS INTERNOS (scroll suave a secciones fuera del hero)
     ========================================================= */
  // Va a una sección y, si la página cambió de alto mientras bajaba (animación del inicio,
  // imágenes que cargan), corrige hasta quedar justo al comienzo de esa sección.
  function goToSection(el) {
    navigating = true;
    const t0 = performance.now();
    window.scrollTo({ top: el.offsetTop, behavior: 'smooth' });
    // mientras baja la página puede cambiar de alto: se re-apunta hasta quedar quieta en la sección
    let stable = 0;
    const check = () => {
      const off = Math.abs(window.scrollY - el.offsetTop);
      if (off > 3 && performance.now() - t0 > 700) window.scrollTo({ top: el.offsetTop, behavior: 'instant' });
      stable = off <= 3 ? stable + 1 : 0;
      if ((stable >= 4 && performance.now() - t0 > 1200) || performance.now() - t0 > 4000) {
        navigating = false; settledY = window.scrollY; snapUntil = performance.now() + 300; return;
      }
      setTimeout(check, 150);
    };
    setTimeout(check, 150);
  }
  document.querySelectorAll('a[href^="#"]:not([href="#comprar"]):not([href="#"])').forEach((a) => {
    a.addEventListener('click', (e) => {
      const el = document.querySelector(a.getAttribute('href'));
      if (!el) return;
      e.preventDefault();
      closeCart();
      setMenu(false);
      if (a.dataset.faqTab) selectFaq(a.dataset.faqTab);
      goToSection(el);
    });
  });

  /* =========================================================
     FAQ CON PESTAÑAS
     ========================================================= */
  const tabs = { consumer: $('#tabConsumer'), business: $('#tabBusiness') };
  const panels = { consumer: $('#faqConsumer'), business: $('#faqBusiness') };
  function selectFaq(key) {
    Object.keys(tabs).forEach((k) => {
      const on = k === key;
      tabs[k].setAttribute('aria-selected', on);
      tabs[k].tabIndex = on ? 0 : -1;
      panels[k].hidden = !on;
    });
    const aud = key === 'consumer' ? 'faq' : 'business';
    $('#faq').dataset.audience = aud;
    if (typeof setAudience === 'function' && waFloat) setAudience(aud);
  }
  tabs.consumer.addEventListener('click', () => selectFaq('consumer'));
  tabs.business.addEventListener('click', () => selectFaq('business'));
  document.querySelector('[role="tablist"]').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const next = tabs.consumer.getAttribute('aria-selected') === 'true' ? 'business' : 'consumer';
    selectFaq(next); tabs[next].focus();
  });

  /* =========================================================
     WHATSAPP: mensaje distinto según la sección que estás viendo
     ========================================================= */
  const WA_NUMBER = '5491138252718'; // +54 9 11 3825-2718: todos los botones y formularios llegan acá
  // mensaje prearmado según el botón o la sección desde donde escriben
  const WA_MSG = {
    consumer: { text: 'Hola Reaktor, quiero hacer una consulta sobre Reaktor Original.' },
    buy: { text: 'Hola Reaktor, quiero comprar Reaktor Original. Formato (1,5 L x6 o 500 ml x8): , Cantidad de packs: , Localidad: ' },
    bulk: { text: 'Hola Reaktor, quiero comprar más de 10 packs. Formato (1,5 L x6 o 500 ml x8): , Cantidad de packs: , Localidad: ' },
    local: { text: 'Hola Reaktor, quiero ir a comprarla en persona. ¿Dónde la consigo? Estoy en (localidad y provincia): ' },
    business: { text: 'Hola Reaktor, tengo un punto de venta y quiero vender Reaktor. Provincia: , Localidad: , Tipo de negocio: ' },
    dist: { text: 'Hola Reaktor, quiero ser distribuidor. País: , Zona que cubro: , Empresa: ' },
    faq: { text: 'Hola Reaktor, tengo una pregunta que no encontré en las preguntas frecuentes: ' },
    contact: { text: 'Hola Reaktor, les escribo desde la página web. Mi consulta es: ' },
  };
  const waFloat = $('#waFloat');
  const waBubble = $('#waBubble');
  const waUrl = (k) => `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent((WA_MSG[k] || WA_MSG.consumer).text)}`;
  function setAudience(k) {
    waFloat.href = waUrl(k);
    waFloat.dataset.audience = k;
  }
  setAudience('consumer');
  document.querySelectorAll('.wa-link').forEach((a) => {
    a.href = waUrl(a.dataset.wa || 'consumer');
    a.target = '_blank'; a.rel = 'noopener';
  });
  const audIO = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) setAudience(en.target.dataset.audience); });
  }, { rootMargin: '-45% 0px -45% 0px' });
  document.querySelectorAll('section[data-audience]').forEach((el) => audIO.observe(el));
  // aparece cuando el visitante ya pasó el hero (no tapa la escena del video)
  const waToggle = () => {
    // aparece recién al dejar atrás el hero (no tapa el panel de compra)
    const on = window.scrollY > heroEnd() + window.innerHeight * 0.5;
    waFloat.classList.toggle('show', on);
    waBubble.classList.toggle('show', on && !bubbleGone);
    // en celular el globito se muestra unos segundos y queda solo el logo
    if (on && !bubbleTimer && window.matchMedia('(max-width: 820px)').matches) {
      bubbleTimer = setTimeout(() => { bubbleGone = true; waBubble.classList.remove('show'); }, 5000);
    }
  };
  let bubbleGone = false, bubbleTimer = 0;
  window.addEventListener('scroll', waToggle, { passive: true });
  waToggle();

  /* =========================================================
     VENTANAS: "Conocé Reaktor" y "Otros países de Latinoamérica"
     ========================================================= */
  let lastFocus = null;
  function openModal(id) {
    const m = document.getElementById(id); if (!m) return;
    closeCart();
    lastFocus = document.activeElement;
    m.hidden = false;
    requestAnimationFrame(() => m.classList.add('open'));
    document.body.classList.add('modal-open');
    const f = m.querySelector('.modal-close'); if (f) f.focus({ preventScroll: true });
  }
  function closeModal(m) {
    if (!m || m.hidden) return;
    m.classList.remove('open');
    document.body.classList.remove('modal-open');
    setTimeout(() => { m.hidden = true; }, 300);
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }
  document.querySelectorAll('.story-open').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); openModal('storyModal'); }));
  document.querySelectorAll('.modal').forEach((m) => {
    m.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeModal(m); });
    m.querySelectorAll('[data-close-go]').forEach((a) => a.addEventListener('click', () => closeModal(m)));
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') document.querySelectorAll('.modal.open').forEach(closeModal);
  });

  /* =========================================================
     QUIERO SER DISTRIBUIDOR: "Soy de Argentina" / "Soy de otro país"
     Al elegir, se abre el formulario; al enviar, llega por WhatsApp.
     ========================================================= */
  const joinForms = { shop: $('#joinShop'), dist: $('#joinDist') };

  // Países de Latinoamérica con su código telefónico (se completa solo al elegir)
  const LATAM = [
    ['Argentina', '+54 9'], ['Bolivia', '+591'], ['Brasil', '+55'], ['Chile', '+56'], ['Colombia', '+57'], ['Costa Rica', '+506'],
    ['Cuba', '+53'], ['Ecuador', '+593'], ['El Salvador', '+503'], ['Guatemala', '+502'], ['Haití', '+509'],
    ['Honduras', '+504'], ['México', '+52'], ['Nicaragua', '+505'], ['Panamá', '+507'], ['Paraguay', '+595'],
    ['Perú', '+51'], ['Puerto Rico', '+1'], ['República Dominicana', '+1'], ['Uruguay', '+598'], ['Venezuela', '+58'],
  ];
  document.querySelectorAll('select[data-latam]').forEach((sel) => {
    sel.innerHTML = '<option value="">Elegí tu país</option>' +
      LATAM.map(([n, c]) => `<option value="${n}" data-dial="${c}">${n} (${c})</option>`).join('');
    const dial = sel.closest('form').querySelector('[data-prefix]');
    sel.addEventListener('change', () => {
      const o = sel.selectedOptions[0];
      if (dial) dial.textContent = (o && o.dataset.dial) || '+ ···';
    });
  });
  const dialOf = (form) => { const o = form.querySelector('select[data-latam]').selectedOptions[0]; return (o && o.dataset.dial) || ''; };

  function sendJoin(form, lines, next) {
    if (!form.reportValidity()) return;
    const txt = lines.filter(Boolean).join(String.fromCharCode(10));
    window.open(`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(txt)}`, '_blank', 'noopener');
    form.reset();
    // puntos de venta: después del formulario, a la tienda con precios mayoristas
    if (next) { toast('¡Gracias! Te llevamos a la tienda mayorista…'); setTimeout(() => { location.href = next; }, 900); return; }
    toast('¡Gracias! Te contactamos a la brevedad.');
  }
  joinForms.shop.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = new FormData(joinForms.shop);
    sendJoin(joinForms.shop, [
      'Hola Reaktor, tengo un punto de venta y quiero vender Reaktor.',
      `Tipo: ${d.get('tipo')}`,
      `Nombre: ${d.get('nombre')}`,
      d.get('negocio') && `Negocio: ${d.get('negocio')}`,
      `Provincia: ${d.get('provincia')} · Localidad: ${d.get('localidad')}`,
      d.get('direccion') && `Dirección: ${d.get('direccion')}`,
      d.get('email') && `Email: ${d.get('email')}`,
      d.get('rubro') && `Rubro: ${d.get('rubro')}`,
      `WhatsApp: +54 9 ${d.get('whatsapp')}`,
    ], TIENDANUBE_PDV_URL);
  });
  joinForms.dist.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = new FormData(joinForms.dist);
    sendJoin(joinForms.dist, [
      `Hola Reaktor, quiero ser distribuidor en ${d.get('pais')}.`,
      `Zona: ${d.get('zona')}`,
      `Nombre: ${d.get('nombre')}`,
      d.get('negocio') && `Empresa: ${d.get('negocio')}`,
      `WhatsApp: ${dialOf(joinForms.dist)} ${d.get('whatsapp')}`,
      d.get('email') && `Email: ${d.get('email')}`,
      d.get('alcance') && `Comercios a los que llega: ${d.get('alcance')}`,
      d.get('mensaje') && `Mensaje: ${d.get('mensaje')}`,
    ]);
  });

  /* =========================================================
     LÍNEA DE TIEMPO: se "carga" de energía al scrollear
     ========================================================= */
  const timeline = $('#timeline');
  if (timeline) {
    const fill = timeline.querySelector('.tl-fill');
    const items = [...timeline.querySelectorAll('.tl-item')];
    const tlUpdate = () => {
      const r = timeline.getBoundingClientRect();
      const mid = window.innerHeight * 0.8;
      const p = clamp((mid - r.top) / r.height);
      fill.style.height = `${p * 100}%`;
      items.forEach((it) => {
        const ir = it.getBoundingClientRect();
        it.classList.toggle('on', ir.top + 30 < mid);
      });
    };
    window.addEventListener('scroll', tlUpdate, { passive: true });
    window.addEventListener('resize', tlUpdate);
    tlUpdate();
  }

  // Instagram: el script oficial se carga recién al acercarse al post
  const igWrap = $('#igWrap');
  if (igWrap) {
    const igIO = new IntersectionObserver((en) => {
      if (!en.some((x) => x.isIntersecting)) return;
      igIO.disconnect();
      if (window.instgrm) { window.instgrm.Embeds.process(); return; }
      const sc = document.createElement('script');
      sc.async = true; sc.src = 'https://www.instagram.com/embed.js';
      document.body.appendChild(sc);
    }, { rootMargin: '800px 0px' });
    igIO.observe(igWrap);
  }

  renderCart();
})();
