// Invloedrijk Communiceren App, versie 1.3.1
(function () {
  "use strict";

  const app = document.getElementById("app");
  const toastEl = document.getElementById("toast");

  const DAG = 24 * 60 * 60 * 1000;
  const INTERVAL_DAGEN = [0, 1, 3, 7, 16, 35, 75];
  const BEHEERST_BAK = 3;
  const SESSIE_GROOTTE = 10;
  const MAX_NIEUW_DAGMIX = 5;
  const VORMEN = {
    tweestappen: "Twee stappen",
    herken: "Herken het patroon"
  };
  const REDENEN = [
    "Twee antwoorden zijn goed",
    "Het juiste antwoord klopt niet",
    "De zin klinkt onnatuurlijk",
    "Te makkelijk",
    "Anders"
  ];

  const S = {
    user: null,
    content: null,
    states: new Map(),
    flags: new Map(),
    attempts: [],
    settings: loadSettings(),
    sessie: null,
    view: "laden"
  };

  // ---------- hulpfuncties ----------
  function esc(t) {
    return String(t == null ? "" : t)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function shuffle(a) {
    const b = a.slice();
    for (let i = b.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [b[i], b[j]] = [b[j], b[i]];
    }
    return b;
  }
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("zichtbaar");
    clearTimeout(toast.t);
    toast.t = setTimeout(() => toastEl.classList.remove("zichtbaar"), 3200);
  }
  function loadSettings() {
    try { return Object.assign({ bedenkEerst: true }, JSON.parse(localStorage.getItem("oefenapp-instellingen"))); }
    catch (e) { return { bedenkEerst: true }; }
  }
  function saveSettings() {
    try { localStorage.setItem("oefenapp-instellingen", JSON.stringify(S.settings)); } catch (e) { /* negeren */ }
  }
  const key = (itemId, vorm) => itemId + "|" + vorm;
  const now = () => Date.now();

  function veilig(promise) {
    return promise.catch((e) => {
      console.error(e);
      toast("Opslaan mislukt. Controleer je verbinding.");
    });
  }

  // ---------- inhoud ----------
  async function laadInhoud() {
    const get = async (p) => {
      const r = await fetch("content/" + p, { cache: "no-cache" });
      if (!r.ok) throw new Error("Kon " + p + " niet laden");
      return r.json();
    };
    const index = await get("index.json");
    const pat = await get("patronen.json");
    const patronen = new Map(pat.patronen.map((p) => [p.naam, p]));
    const items = new Map();
    const sets = new Map();
    for (const les of index.lessen) {
      for (const ond of les.onderdelen) {
        ond.setData = [];
        for (const pad of ond.sets) {
          const set = await get(pad);
          set.pad = pad;
          sets.set(pad, set);
          ond.setData.push(set);
          for (const it of set.items) {
            it.les = les.id; it.onderdeel = ond.id; it.set = pad;
            items.set(it.id, it);
          }
        }
      }
    }
    return { index, patronen, items, sets };
  }

  async function laadVoortgang() {
    const d = await Store.loadAll();
    S.states = new Map(d.states.map((s) => [key(s.item_id, s.oefenvorm), s]));
    S.flags = new Map(d.flags.map((f) => [f.item_id, f]));
    S.attempts = d.attempts || [];
  }

  // ---------- planning ----------
  function isDue(st) { return st && new Date(st.volgende).getTime() <= now(); }

  function itemsVan(scope) {
    let lijst = [...S.content.items.values()];
    if (scope.set) lijst = lijst.filter((i) => i.set === scope.set);
    if (scope.les) lijst = lijst.filter((i) => i.les === scope.les);
    if (scope.onderdeel) lijst = lijst.filter((i) => i.onderdeel === scope.onderdeel);
    return lijst.filter((i) => !S.flags.has(i.id));
  }

  function dagmixTelling() {
    const items = itemsVan({});
    const due = new Set();
    let nieuw = 0;
    for (const it of items) {
      for (const v of Object.keys(VORMEN)) if (isDue(S.states.get(key(it.id, v)))) due.add(it.id);
    }
    nieuw = nieuwInIntroductievolgorde(items.filter((it) => !S.states.has(key(it.id, "tweestappen")))).length;
    return { due: due.size, nieuw: Math.min(nieuw, MAX_NIEUW_DAGMIX) };
  }

  function bouwRij(opts) {
    const items = itemsVan(opts.scope || {});
    const vormen = opts.vorm ? [opts.vorm] : Object.keys(VORMEN);
    const gebruikt = new Set();
    const rij = [];
    const voegToe = (item, vorm) => {
      if (gebruikt.has(item.id) || rij.length >= SESSIE_GROOTTE) return;
      gebruikt.add(item.id);
      rij.push({ item, vorm });
    };

    const due = [];
    for (const it of items) for (const v of vormen) {
      const st = S.states.get(key(it.id, v));
      if (isDue(st)) due.push({ it, v, t: new Date(st.volgende).getTime() });
    }
    due.sort((a, b) => a.t - b.t).forEach((d) => voegToe(d.it, d.v));

    const nieuwVorm = opts.vorm || "tweestappen";
    let nieuw = items.filter((it) => !S.states.has(key(it.id, nieuwVorm)));
    if (opts.dagmix) nieuw = nieuwInIntroductievolgorde(nieuw);
    nieuw = shuffle(nieuw);
    const maxNieuw = opts.dagmix ? MAX_NIEUW_DAGMIX : SESSIE_GROOTTE;
    nieuw.slice(0, maxNieuw).forEach((it) => voegToe(it, nieuwVorm));

    if (opts.aanvullen) {
      const later = [];
      for (const it of items) for (const v of vormen) {
        const st = S.states.get(key(it.id, v));
        if (st && !isDue(st)) later.push({ it, v, t: new Date(st.volgende).getTime() });
      }
      later.sort((a, b) => a.t - b.t).forEach((d) => voegToe(d.it, d.v));
    }
    return shuffle(rij);
  }

  // De dagmix introduceert patronen geleidelijk: nieuwe opgaven komen uit de
  // eerste twee sets (in de volgorde van index.json) die nog onbekende opgaven hebben.
  function nieuwInIntroductievolgorde(nieuw) {
    const open = new Set(nieuw.map((it) => it.set));
    const volgorde = [...S.content.sets.keys()].filter((pad) => open.has(pad)).slice(0, 2);
    return nieuw.filter((it) => volgorde.includes(it.set));
  }

  function plan(oud, goed, zeker) {
    let bak = oud ? oud.bak : 0;
    let volgende;
    if (!goed) {
      bak = 0;
      volgende = now() + 10 * 60 * 1000;
    } else if (zeker) {
      bak = Math.min(bak + 1, INTERVAL_DAGEN.length - 1);
      volgende = now() + INTERVAL_DAGEN[bak] * DAG;
    } else {
      bak = Math.max(bak, 1);
      volgende = now() + DAG;
    }
    return { bak, volgende: new Date(volgende).toISOString() };
  }

  // ---------- sessie ----------
  function startSessie(titel, rij, terug) {
    if (!rij.length) { toast("Er zijn hier nu geen opgaven."); return; }
    S.sessie = { titel, rij, i: 0, terug, resultaten: [] };
    startItem();
  }

  function startItem() {
    const s = S.sessie;
    const { item, vorm } = s.rij[s.i];
    s.huidig = {
      item, vorm, fase: "kies", stap: 1,
      getoond: !S.settings.bedenkEerst,
      start: now(), keuze: null, uitkomst: {}, vlagOpen: false,
      opties: vorm === "herken" ? herkenOpties(item) : shuffle(item.stap1.opties)
    };
    render();
  }

  function herkenOpties(item) {
    const alle = [...S.content.patronen.values()];
    const juist = S.content.patronen.get(item.patroon);
    const gekozen = [juist];
    const pak = (p) => { if (p && !gekozen.includes(p) && gekozen.length < 4) gekozen.push(p); };
    if (item.patroon !== "Verkleiner") pak(S.content.patronen.get("Verkleiner"));
    shuffle(alle.filter((p) => p.familie === juist.familie)).forEach((p) => { if (gekozen.length < 3) pak(p); });
    shuffle(alle).forEach(pak);
    return shuffle(gekozen).map((p) => ({ type: p.naam === item.patroon ? "juist" : "fout", tekst: p.naam }));
  }

  function eersteKeer(itemId, vorm, stap) {
    return !S.attempts.some((a) => a.item_id === itemId && a.oefenvorm === vorm && a.stap === stap);
  }

  function bevestig(zekerheid) {
    const h = S.sessie.huidig;
    const optie = h.opties.find((o) => o.tekst === h.keuze);
    const goed = optie.type === "juist";
    const poging = {
      user_id: S.user.id,
      item_id: h.item.id,
      oefenvorm: h.vorm,
      stap: h.stap,
      gekozen: h.vorm === "herken" ? optie.tekst : optie.type,
      goed,
      zekerheid,
      eerste_keer: eersteKeer(h.item.id, h.vorm, h.stap),
      duur_ms: Math.round(now() - h.start),
      patroon: h.item.patroon
    };
    S.attempts.unshift(Object.assign({ gemaakt_op: new Date().toISOString() }, poging));
    veilig(Store.addAttempt(poging));
    h.uitkomst["stap" + h.stap] = { goed, zekerheid, keuze: h.keuze };
    h.fase = "feedback";
    render();
  }

  function rondItemAf(overslaan) {
    const s = S.sessie;
    const h = s.huidig;
    if (!overslaan) {
      const u1 = h.uitkomst.stap1, u2 = h.uitkomst.stap2;
      const goed = u1.goed && (h.vorm === "herken" || u2.goed);
      const zeker = u1.zekerheid === "zeker" && (h.vorm === "herken" || u2.zekerheid === "zeker");
      const oud = S.states.get(key(h.item.id, h.vorm));
      const p = plan(oud, goed, zeker);
      const st = {
        user_id: S.user.id,
        item_id: h.item.id,
        oefenvorm: h.vorm,
        bak: p.bak,
        volgende: p.volgende,
        keer_gezien: (oud ? oud.keer_gezien : 0) + 1,
        laatst_goed: goed,
        laatste_zekerheid: zeker ? "zeker" : "onzeker",
        bijgewerkt_op: new Date().toISOString()
      };
      S.states.set(key(h.item.id, h.vorm), st);
      veilig(Store.saveState(st));
      s.resultaten.push({ goed, zeker });
    }
    s.i++;
    if (s.i >= s.rij.length) { S.view = "einde"; render(); }
    else startItem();
  }

  function volgende() {
    const h = S.sessie.huidig;
    if (h.vorm === "tweestappen" && h.stap === 1) {
      Object.assign(h, {
        stap: 2, fase: "kies", keuze: null, vlagOpen: false,
        getoond: !S.settings.bedenkEerst, start: now(),
        opties: shuffle(h.item.stap2.opties)
      });
      render();
    } else {
      rondItemAf(false);
    }
  }

  async function markeer(reden, toelichting) {
    const h = S.sessie.huidig;
    const f = { user_id: S.user.id, item_id: h.item.id, reden, toelichting: toelichting || null };
    S.flags.set(h.item.id, Object.assign({ gemaakt_op: new Date().toISOString() }, f));
    veilig(Store.setFlag(f));
    toast("Gemarkeerd. Deze opgave komt niet meer terug.");
    rondItemAf(true);
  }

  // ---------- weergave ----------
  function render(houdScroll) {
    if (!houdScroll) window.scrollTo(0, 0);
    const v = S.view;
    if (v === "laden") app.innerHTML = `<div class="laden">Laden…</div>`;
    else if (v === "login") app.innerHTML = viewLogin();
    else if (v === "home") app.innerHTML = viewHome();
    else if (v === "les") app.innerHTML = viewLes();
    else if (v === "sessie") app.innerHTML = viewSessie();
    else if (v === "einde") app.innerHTML = viewEinde();
    else if (v === "analyse") app.innerHTML = viewAnalyse();
    else if (v === "instellingen") app.innerHTML = viewInstellingen();
  }

  function demoBalk() {
    return Store.demo
      ? `<div class="demo">Demomodus: je voortgang blijft alleen in deze browser. Vul config.js in om Supabase te gebruiken.</div>`
      : "";
  }

  function viewLogin() {
    return `${demoBalk()}
    <section class="login">
      <div class="logo"><img src="icon.svg" alt="" width="56" height="56"></div>
      <h1>Invloedrijk Communiceren App</h1>
      <form id="loginForm" novalidate>
        <label>E-mailadres<input type="email" id="email" autocomplete="username" ${Store.demo ? 'value="demo@voorbeeld.nl"' : ""}></label>
        <label>Wachtwoord<input type="password" id="wachtwoord" autocomplete="current-password" ${Store.demo ? 'value="demo"' : ""}></label>
        <p class="fout" id="loginFout"></p>
        <button class="primair" type="submit">Inloggen</button>
      </form>
    </section>`;
  }

  function percentage(lijst) {
    if (!lijst.length) return 0;
    const b = lijst.filter((it) => {
      const st = S.states.get(key(it.id, "tweestappen"));
      return st && st.bak >= BEHEERST_BAK;
    }).length;
    return Math.round((b / lijst.length) * 100);
  }

  function viewHome() {
    const t = dagmixTelling();
    const uur = new Date().getHours();
    const groet = uur < 12 ? "Goedemorgen" : uur < 18 ? "Goedemiddag" : "Goedenavond";
    const lessen = S.content.index.lessen.map((les) => {
      const items = itemsVan({ les: les.id });
      return `<button class="rij" data-act="les" data-les="${esc(les.id)}">
        <span>${esc(les.titel)}</span><span class="meta">${percentage(items)}% beheerst</span></button>`;
    }).join("");
    return `${demoBalk()}
    <header class="kop">
      <h1>${groet}</h1>
      <div class="kopknoppen">
        <button class="icoon" data-act="analyse" aria-label="Analyse">${svgBalk}</button>
        <button class="icoon" data-act="instellingen" aria-label="Instellingen">${svgTand}</button>
      </div>
    </header>
    <section class="kaart dagmix">
      <h2>Dagmix</h2>
      <p class="meta">${t.due} te herhalen · ${t.nieuw} nieuw</p>
      ${t.due + t.nieuw > 0
        ? `<button class="primair" data-act="dagmix">Start</button>`
        : `<p>Niets te herhalen vandaag.</p><button data-act="dagmixExtra">Toch oefenen</button>`}
    </section>
    <h3 class="label">Lessen</h3>
    <div class="lijst">${lessen}</div>
    ${installPrompt && !geinstalleerd() ? `<div class="kaart installeer"><p>Zet de app op je telefoon, dan open je hem met één tik.</p><button data-act="installeer">Installeren</button></div>` : ""}`;
  }

  function viewLes() {
    const les = S.content.index.lessen.find((l) => l.id === S.lesId);
    const fam = new Map(S.content.index.families.map((f) => [f.code, f.naam]));
    const blokken = les.onderdelen.map((ond) => {
      const alle = ond.setData.flatMap((set) => set.items).filter((i) => !S.flags.has(i.id));
      const mix = `<div class="kaart dagmix">
          <div class="rijkop"><h3>Alle patronen door elkaar</h3><span class="meta">${alle.length} opgaven · ${percentage(alle)}% beheerst</span></div>
          <div class="lijst">${Object.entries(VORMEN).map(([v, naam]) =>
            `<button class="rij" data-act="oefenOnderdeel" data-ond="${esc(ond.id)}" data-vorm="${v}"><span>${esc(naam)}</span><span class="pijl">›</span></button>`).join("")}</div></div>`;
      const perFamilie = new Map();
      for (const set of ond.setData) {
        const f = set.familie || "";
        if (!perFamilie.has(f)) perFamilie.set(f, []);
        perFamilie.get(f).push(set);
      }
      const families = [...perFamilie.keys()].sort().map((f) => {
        const sets = perFamilie.get(f).sort((a, b) => a.titel.localeCompare(b.titel, "nl")).map((set) => {
          const items = set.items.filter((i) => !S.flags.has(i.id));
          const open = S.openSet === set.pad;
          const vormen = open ? `<div class="lijst" style="margin-top:8px">${Object.entries(VORMEN).map(([v, naam]) =>
            `<button class="rij" data-act="oefenSet" data-set="${esc(set.pad)}" data-vorm="${v}"><span>${esc(naam)}</span><span class="pijl">›</span></button>`).join("")}</div>` : "";
          return `<div class="kaart setkaart">
            <button class="rij kaal" data-act="toggleSet" data-set="${esc(set.pad)}">
              <span>${esc(set.titel)}</span><span class="meta">${items.length} · ${percentage(items)}% ${open ? "▾" : "▸"}</span></button>${vormen}</div>`;
        }).join("");
        return `<h3 class="label">${f ? "Familie " + esc(f) + " · " + esc(fam.get(f) || "") : "Overig"}</h3>${sets}`;
      }).join("");
      return `<h3 class="label">${esc(ond.titel)}</h3>${mix}${families}`;
    }).join("");
    return `<header class="kop"><button class="terug" data-act="home">‹ Start</button></header>
      <h1>${esc(les.titel)}</h1>${blokken}`;
  }

  function optieKnop(o, h) {
    const gekozen = h.keuze === o.tekst;
    if (h.fase === "feedback") {
      const cls = o.type === "juist" ? "goed" : gekozen ? "fout" : "neutraal";
      const uitleg = o.uitleg ? `<span class="uitleg">${esc(o.uitleg)}</span>` : "";
      const teken = o.type === "juist" ? "✓ " : gekozen ? "✗ " : "";
      return `<div class="optie ${cls}"><span>${teken}${esc(o.tekst)}</span>${uitleg}</div>`;
    }
    return `<button class="optie ${gekozen ? "gekozen" : ""}" data-act="kies" data-tekst="${esc(o.tekst)}">${esc(o.tekst)}</button>`;
  }

  function patroonKaart(item, stap) {
    const p = S.content.patronen.get(item.patroon);
    const eerste = `<p><span class="klein">Eerste vraag (tabel)</span><br>${esc(p.eersteVraag)}</p>`;
    const door = `<p><span class="klein">Door naar belang (tabel)</span><br>${esc(p.doorNaarBelang)}</p>`;
    const tabelvraag = stap === 1 ? eerste : stap === 2 ? door : eerste + door;
    return `<div class="patroon">
      <p class="pnaam">${esc(item.patroon)}${p.familie !== "-" ? ` <span class="klein">· familie ${esc(p.familie)}</span>` : ""}</p>
      <p class="klein">${esc(item.signaal)}</p>
      <p><span class="klein">Verbergt vaak</span><br>${esc(p.verbergt)}</p>
      ${tabelvraag}
    </div>`;
  }

  function vlagPaneel() {
    return `<div class="vlag">
      <p><strong>Waarom is deze opgave onbruikbaar?</strong></p>
      <div class="redenen">${REDENEN.map((r) => `<button class="reden" data-act="reden" data-reden="${esc(r)}">${esc(r)}</button>`).join("")}</div>
      <label class="klein">Toelichting (mag leeg)<textarea id="vlagToelichting" rows="2"></textarea></label>
      <p class="fout" id="vlagFout"></p>
      <div class="knoppen"><button data-act="vlagAnnuleer">Annuleren</button><button class="primair" data-act="vlagBevestig">Markeren</button></div>
    </div>`;
  }

  function viewSessie() {
    const s = S.sessie, h = s.huidig, it = h.item;
    const voortgang = Math.round((s.i / s.rij.length) * 100);
    const herken = h.vorm === "herken";
    let opdracht;
    if (herken) opdracht = "Welk patroon hoor je?";
    else if (h.stap === 1) opdracht = "Stap 1 · Wat is je eerste reactie?";
    else opdracht = "Stap 2 · Wat zeg je nu?";

    let context = `<blockquote class="zin">“${esc(it.zin)}”</blockquote>`;
    if (!herken && h.stap === 2) {
      const juist1 = it.stap1.opties.find((o) => o.type === "juist").tekst;
      context = `<div class="gesprek">
        <p class="ander">“${esc(it.zin)}”</p>
        <p class="jij">${esc(juist1)}</p>
        <p class="ander">“${esc(it.antwoord)}”</p></div>`;
    }

    let midden;
    if (h.fase === "kies" && !h.getoond) {
      midden = `<button class="bedenk" data-act="toon">${herken ? "Benoem eerst zelf het patroon." : "Bedenk eerst zelf wat je zou zeggen."}<br><span class="klein">Tik om de opties te tonen</span></button>`;
    } else {
      midden = `<div class="opties">${h.opties.map((o) => optieKnop(o, h)).join("")}</div>`;
      if (h.fase === "kies" && h.keuze) {
        midden += `<p class="klein label">Hoe zeker ben je?</p>
          <div class="zeker">
            <button data-act="zeker" data-z="gok">Gok</button>
            <button data-act="zeker" data-z="twijfel">Twijfel</button>
            <button data-act="zeker" data-z="zeker">Zeker</button>
          </div>`;
      }
    }

    let onder = "";
    if (h.fase === "feedback") {
      const u = h.uitkomst["stap" + h.stap];
      const oordeel = u.goed
        ? (u.zekerheid === "zeker" ? "Goed." : "Goed, maar je was niet zeker.")
        : "Niet de beste keuze.";
      const laatste = herken || h.stap === 2;
      const knopTekst = !laatste ? "Verder naar stap 2" : (s.i + 1 >= s.rij.length ? "Afronden" : "Volgende");
      onder = `<p class="oordeel ${u.goed ? "ok" : "nok"}">${oordeel}</p>
        ${patroonKaart(it, herken ? 0 : h.stap)}
        ${h.vlagOpen ? vlagPaneel() : ""}
        <button class="primair vast" data-act="volgende">${knopTekst}</button>
        ${h.vlagOpen ? "" : `<button class="link" data-act="vlagOpen">Opgave onbruikbaar</button>`}`;
    }

    return `<header class="kop sessiekop">
        <button class="terug" data-act="stopSessie">‹ Stoppen</button>
        <span class="meta">${esc(VORMEN[h.vorm])} · ${s.i + 1}/${s.rij.length}</span>
      </header>
      <div class="balk"><span style="width:${voortgang}%"></span></div>
      <p class="opdracht">${opdracht}</p>
      ${context}${midden}${onder}`;
  }

  function viewEinde() {
    const r = S.sessie.resultaten;
    const goed = r.filter((x) => x.goed).length;
    const onzeker = r.filter((x) => x.goed && !x.zeker).length;
    return `<section class="einde">
      <h1>Ronde klaar</h1>
      <div class="cijfers">
        <div class="cijfer"><span class="klein">Goed</span><strong>${goed} / ${r.length}</strong></div>
        <div class="cijfer"><span class="klein">Goed maar onzeker</span><strong>${onzeker}</strong></div>
      </div>
      <p class="meta">Wat je fout had, komt over tien minuten terug in de dagmix. Wat goed maar onzeker was, komt morgen terug.</p>
      <button class="primair" data-act="home">Naar start</button>
    </section>`;
  }

  function viewAnalyse() {
    const items = [...S.content.items.values()];
    const beheerst = items.filter((it) => {
      const st = S.states.get(key(it.id, "tweestappen"));
      return st && st.bak >= BEHEERST_BAK;
    }).length;
    const onzeker = [...S.states.values()].filter((s) => s.laatst_goed && s.laatste_zekerheid !== "zeker").length;
    const stap1 = S.attempts.filter((a) => a.stap === 1).slice(0, 50);
    const tempo = stap1.length ? (stap1.reduce((t, a) => t + (a.duur_ms || 0), 0) / stap1.length / 1000).toFixed(1).replace(".", ",") : "–";

    // nieuwe zinnen per patroon (eerste keer, stap 1)
    const perPatroon = new Map();
    for (const a of S.attempts) {
      if (!a.eerste_keer || a.stap !== 1) continue;
      const p = perPatroon.get(a.patroon) || { goed: 0, n: 0, recent: [] };
      p.n++; if (a.goed) p.goed++;
      if (p.recent.length < 5) p.recent.push(a.goed);
      perPatroon.set(a.patroon, p);
    }
    const patroonRijen = [...perPatroon.entries()].sort((a, b) => b[1].n - a[1].n).map(([naam, p]) => {
      const pct = Math.round((p.goed / p.n) * 100);
      const recentGoed = p.recent.filter(Boolean).length;
      const status = p.recent.length >= 5 && recentGoed >= 4 ? `<span class="tag ok">beheerst</span>` : "";
      return `<div class="prij"><div class="rijkop"><span>${esc(naam)} ${status}</span><span class="meta">${p.goed}/${p.n}</span></div>
        <div class="balk klein"><span style="width:${pct}%"></span></div></div>`;
    }).join("") || `<p class="meta">Nog geen gegevens.</p>`;

    // verwarring bij herkennen
    const verw = new Map();
    for (const a of S.attempts) {
      if (a.oefenvorm !== "herken" || a.goed) continue;
      const k = a.patroon + " → " + a.gekozen;
      verw.set(k, (verw.get(k) || 0) + 1);
    }
    const verwRijen = [...verw.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
      .map(([k, n]) => `<div class="rij statisch"><span>${esc(k)}</span><span class="meta">${n}×</span></div>`).join("")
      || `<p class="meta">Nog geen verwarring gemeten.</p>`;

    // keuzes bij twee stappen
    const fout = S.attempts.filter((a) => a.oefenvorm === "tweestappen" && !a.goed);
    const bijna = fout.filter((a) => a.gekozen.startsWith("bijna")).length;
    const mis = fout.filter((a) => a.gekozen === "misgreep").length;

    const vlaggen = [...S.flags.values()].map((f) => {
      const it = S.content.items.get(f.item_id);
      return `<div class="vlagrij">
        <p class="klein">${esc(f.item_id)} · ${esc(f.reden)}</p>
        <p>“${esc(it ? it.zin : "onbekende opgave")}”</p>
        ${f.toelichting ? `<p class="klein">${esc(f.toelichting)}</p>` : ""}
        <button class="link" data-act="ontvlag" data-id="${esc(f.item_id)}">Terugzetten</button></div>`;
    }).join("");

    return `<header class="kop"><button class="terug" data-act="home">‹ Start</button></header>
      <h1>Analyse</h1>
      <div class="cijfers">
        <div class="cijfer"><span class="klein">Beheerst</span><strong>${beheerst}</strong></div>
        <div class="cijfer"><span class="klein">Tempo stap 1</span><strong>${tempo} s</strong></div>
        <div class="cijfer"><span class="klein">Goed maar onzeker</span><strong>${onzeker}</strong></div>
        <div class="cijfer"><span class="klein">Gemarkeerd</span><strong>${S.flags.size}</strong></div>
      </div>
      <h3 class="label">Nieuwe zinnen per patroon</h3>
      <p class="meta">Alleen de eerste keer dat je een zin ziet telt mee. Beheerst: 4 van de laatste 5 goed.</p>
      ${patroonRijen}
      <h3 class="label">Vaakst verward (herkennen)</h3>
      ${verwRijen}
      <h3 class="label">Twee stappen: soort fout</h3>
      <div class="rij statisch"><span>Bijna goed gekozen</span><span class="meta">${bijna}×</span></div>
      <div class="rij statisch"><span>Misgreep gekozen</span><span class="meta">${mis}×</span></div>
      <h3 class="label">Onbruikbare opgaven</h3>
      ${vlaggen ? `<button data-act="kopieerVlaggen">Kopieer lijst</button>${vlaggen}` : `<p class="meta">Geen opgaven gemarkeerd.</p>`}`;
  }

  function viewInstellingen() {
    return `<header class="kop"><button class="terug" data-act="home">‹ Start</button></header>
      <h1>Instellingen</h1>
      <label class="schakel"><input type="checkbox" id="bedenkEerst" ${S.settings.bedenkEerst ? "checked" : ""}>
        <span>Eerst zelf bedenken, dan de opties tonen</span></label>
      ${geinstalleerd()
        ? `<p class="meta">De app is geïnstalleerd op dit apparaat.</p>`
        : installPrompt
          ? `<button data-act="installeer">App installeren op dit apparaat</button>`
          : `<p class="meta">Installeren: open het menu van Chrome (⋮) en kies <em>App installeren</em> of <em>Toevoegen aan startscherm</em>.</p>`}
      <p class="meta">Ingelogd als ${esc(S.user.email || "")}</p>
      <button data-act="uitloggen">Uitloggen</button>
      <p class="meta versie">Versie 1.3.1</p>`;
  }

  const svgBalk = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>`;
  const svgTand = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>`;

  // ---------- acties ----------
  app.addEventListener("click", (e) => {
    const el = e.target.closest("[data-act]");
    if (!el) return;
    const act = el.dataset.act;
    const h = S.sessie && S.sessie.huidig;
    switch (act) {
      case "home": S.view = "home"; S.sessie = null; render(); break;
      case "les": S.lesId = el.dataset.les; S.view = "les"; render(); break;
      case "analyse": S.view = "analyse"; render(); break;
      case "instellingen": S.view = "instellingen"; render(); break;
      case "dagmix":
        S.view = "sessie";
        startSessie("Dagmix", bouwRij({ dagmix: true }), "home");
        if (!S.sessie) { S.view = "home"; render(); }
        break;
      case "dagmixExtra":
        S.view = "sessie";
        startSessie("Dagmix", bouwRij({ dagmix: true, aanvullen: true }), "home");
        if (!S.sessie) { S.view = "home"; render(); }
        break;
      case "toggleSet":
        S.openSet = S.openSet === el.dataset.set ? null : el.dataset.set; render(true); break;
      case "oefenOnderdeel":
        S.view = "sessie";
        startSessie(VORMEN[el.dataset.vorm], bouwRij({ scope: { onderdeel: el.dataset.ond }, vorm: el.dataset.vorm, aanvullen: true }), "les");
        if (!S.sessie) { S.view = "les"; render(); }
        break;
      case "oefenSet":
        S.view = "sessie";
        startSessie(VORMEN[el.dataset.vorm], bouwRij({ scope: { set: el.dataset.set }, vorm: el.dataset.vorm, aanvullen: true }), "les");
        if (!S.sessie) { S.view = "les"; render(); }
        break;
      case "toon": h.getoond = true; h.start = now(); render(); break;
      case "kies": if (h.fase === "kies") { h.keuze = el.dataset.tekst; render(); } break;
      case "zeker": bevestig(el.dataset.z); break;
      case "volgende": volgende(); break;
      case "stopSessie":
        S.view = S.sessie.terug === "les" ? "les" : "home"; S.sessie = null; render(); break;
      case "vlagOpen": h.vlagOpen = true; h.reden = null; render(); break;
      case "vlagAnnuleer": h.vlagOpen = false; render(); break;
      case "reden":
        h.reden = el.dataset.reden;
        app.querySelectorAll(".reden").forEach((b) => b.classList.toggle("gekozen", b.dataset.reden === h.reden));
        app.querySelector("#vlagFout").textContent = "";
        break;
      case "vlagBevestig": {
        if (!h.reden) { app.querySelector("#vlagFout").textContent = "Kies eerst een reden."; break; }
        markeer(h.reden, app.querySelector("#vlagToelichting").value.trim());
        break;
      }
      case "ontvlag": {
        const id = el.dataset.id;
        S.flags.delete(id);
        veilig(Store.removeFlag(S.user.id, id));
        render();
        break;
      }
      case "kopieerVlaggen": {
        const tekst = [...S.flags.values()].map((f) => {
          const it = S.content.items.get(f.item_id);
          return [f.item_id, f.reden, f.toelichting || "", it ? it.zin : ""].join(" | ");
        }).join("\n");
        (navigator.clipboard ? navigator.clipboard.writeText(tekst) : Promise.reject())
          .then(() => toast("Lijst gekopieerd."))
          .catch(() => toast("Kopiëren lukte niet."));
        break;
      }
      case "installeer": installeer(); break;
      case "uitloggen":
        Store.signOut().then(() => { S.user = null; S.view = "login"; render(); });
        break;
    }
  });

  app.addEventListener("change", (e) => {
    if (e.target.id === "bedenkEerst") { S.settings.bedenkEerst = e.target.checked; saveSettings(); }
  });

  app.addEventListener("submit", async (e) => {
    if (e.target.id !== "loginForm") return;
    e.preventDefault();
    const email = app.querySelector("#email").value.trim();
    const ww = app.querySelector("#wachtwoord").value;
    const fout = app.querySelector("#loginFout");
    if (!email || !ww) { fout.textContent = "Vul je e-mailadres en wachtwoord in."; return; }
    fout.textContent = "";
    try {
      S.user = await Store.signIn(email, ww);
      await naInloggen();
    } catch (err) {
      console.error(err);
      fout.textContent = inlogFout(err);
    }
  });

  app.addEventListener("input", (e) => {
    if (e.target.id === "email" || e.target.id === "wachtwoord") {
      const f = app.querySelector("#loginFout"); if (f) f.textContent = "";
    }
  });

  function inlogFout(err) {
    const m = String((err && (err.message || err.error_description || err.msg)) || err || "");
    const l = m.toLowerCase();
    if (l.includes("invalid login credentials")) return "E-mailadres of wachtwoord klopt niet.";
    if (l.includes("email not confirmed")) return "Je account is nog niet bevestigd. Maak de gebruiker in Supabase opnieuw aan met ‘Auto Confirm User’ aan.";
    if (l.includes("invalid api key") || l.includes("no api key") || l.includes("apikey")) return "De sleutel in config.js wordt niet geaccepteerd. Kopieer de publishable key opnieuw.";
    if (l.includes("failed to fetch") || l.includes("networkerror") || l.includes("load failed")) return "Geen verbinding met Supabase. Controleer de URL in config.js en je internetverbinding.";
    if (l.includes("supabase is not defined") || l.includes("createclient")) return "De Supabase-bibliotheek is niet geladen. Probeer een ander netwerk of zet een adblocker uit.";
    return "Inloggen lukte niet. Melding van Supabase: " + (m || "onbekend");
  }

  async function naInloggen() {
    S.view = "laden"; render();
    try {
      await laadVoortgang();
      S.view = "home";
    } catch (err) {
      console.error(err);
      app.innerHTML = `<section class="einde"><h1>Gegevens laden lukte niet</h1>
        <p class="meta">Controleer of het databasescript is uitgevoerd en of config.js klopt.</p>
        <button data-act="uitloggen">Opnieuw inloggen</button></section>`;
      return;
    }
    render();
  }

  // ---------- installeren als app ----------
  let installPrompt = null;
  const geinstalleerd = () => window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    installPrompt = e;
    if (S.view === "home" || S.view === "instellingen") render();
  });
  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    toast("De app staat nu op je telefoon.");
    if (S.view === "home" || S.view === "instellingen") render();
  });
  async function installeer() {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    render();
  }
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch((e) => console.error(e)));
  }

  // ---------- start ----------
  (async function init() {
    render();
    try {
      S.content = await laadInhoud();
    } catch (err) {
      console.error(err);
      app.innerHTML = `<section class="einde"><h1>Inhoud laden lukte niet</h1><p class="meta">${esc(err.message)}</p></section>`;
      return;
    }
    S.user = await Store.currentUser();
    if (S.user) await naInloggen();
    else { S.view = "login"; render(); }
  })();

  // voor tests
  window.__oefenapp = { S, plan, bouwRij, herkenOpties };
})();
