// Invloedrijk Communiceren App, versie 1.9.7
(function () {
  "use strict";
  const APP_VERSIE = "1.9.7";

  const app = document.getElementById("app");
  const toastEl = document.getElementById("toast");

  const DAG = 24 * 60 * 60 * 1000;
  const INTERVAL_DAGEN = [0, 1, 3, 7, 16, 35, 75];
  const BEHEERST_BAK = 3;
  const SESSIE_GROOTTE = 10;
  // hoe lang het vinkje na een goede tussenstap in beeld blijft
  const AUTODOOR_MS = 800;
  const VORMEN = {
    familie: "Eerst de familie, dan het patroon",
    signaal: "Markeer het signaal",
    herken: "Herken het patroon",
    tweestappen: "Twee stappen",
    volgorde: "Zet in volgorde",
    kern: "Vind de kern",
    bouw: "Bouw het antwoord"
  };
  const VORM_UITLEG = {
    familie: "Kies eerst de familie, daarna het patroon daarbinnen",
    signaal: "Tik de woorden aan die het patroon verraden",
    herken: "Kies direct het patroon",
    tweestappen: "Belangmodelvraag en vervolgvraag naar het belang",
    volgorde: "Kies per deel de beste zin en zet ze in de goede volgorde",
    kern: "Tik de zin aan die vooraan hoort",
    bouw: "Kies per stap van de structuur de beste zin"
  };
  const VORM_KORT = { familie: "Familie", signaal: "Signaal", herken: "Herkennen", tweestappen: "Twee stappen", volgorde: "Volgorde", kern: "Kern", bouw: "Bouwen" };
  // geschatte seconden per opgave, voor de dagmix van ongeveer tien minuten
  const DUUR = { familie: 20, signaal: 25, herken: 15, tweestappen: 75, volgorde: 45, kern: 20, bouw: 60 };
  const DAGMIX_SEC = 600;
  const HERHAAL_SEC = 420;
  // nieuwe zinnen erbij zolang er niet te veel tegelijk in de leerfase zitten
  const MAX_LEREND = 30;
  // de treden die een nieuwe zin in de dagmix doorloopt
  const LADDER = ["familie", "signaal", "tweestappen"];
  // les 2 (structuren): eerst herkennen (volgorde of kern), dan zelf bouwen
  const ladderVan = (it) => !it.structuur ? LADDER : it.structuur === "BLUF" ? ["kern", "bouw"] : ["volgorde", "bouw"];
  const eindvorm = (it) => (it.structuur ? "bouw" : "tweestappen");
  const HERKENNEN = ["familie", "signaal", "herken", "volgorde", "kern"];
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

  // true als versie a hoger is dan versie b ("1.8.1" > "1.8")
  function nieuwer(a, b) {
    const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number);
    for (let i = 0; i < Math.max(x.length, y.length); i++) {
      if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
    }
    return false;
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
    const structuren = index.structuren ? (await get(index.structuren)).structuren : {};
    const naslag = index.naslag ? await get(index.naslag) : null;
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
    return { index, patronen, structuren, naslag, items, sets };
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
  function geschikt(it, vorm) {
    if (it.structuur) {
      if (vorm === "bouw") return true;
      if (vorm === "kern") return Array.isArray(it.begraven);
      if (vorm === "volgorde") return !!it.afleider && !it.begraven;
      return false;
    }
    if (vorm === "bouw" || vorm === "kern" || vorm === "volgorde") return false;
    return vorm !== "signaal" || Array.isArray(it.signaalIdx);
  }

  function dagmixTelling() {
    const rij = bouwDagmix(false);
    const sec = rij.reduce((t, r) => t + DUUR[r.vorm], 0);
    return { due: rij.filter((r) => r.soort === "herhaling").length, nieuw: rij.filter((r) => r.soort === "nieuw").length, min: Math.max(1, Math.round(sec / 60)) };
  }

  // Oefenen vanuit een les: één oefenvorm, tien opgaven.
  function bouwRij(opts) {
    const vorm = opts.vorm;
    const items = itemsVan(opts.scope || {}).filter((it) => geschikt(it, vorm));
    const gebruikt = new Set();
    const rij = [];
    const voegToe = (item) => {
      if (gebruikt.has(item.id) || rij.length >= SESSIE_GROOTTE) return;
      gebruikt.add(item.id);
      rij.push({ item, vorm });
    };
    items.filter((it) => isDue(S.states.get(key(it.id, vorm))))
      .sort((a, b) => new Date(S.states.get(key(a.id, vorm)).volgende) - new Date(S.states.get(key(b.id, vorm)).volgende))
      .forEach(voegToe);
    shuffle(items.filter((it) => !S.states.has(key(it.id, vorm)))).forEach(voegToe);
    items.filter((it) => S.states.has(key(it.id, vorm)) && !isDue(S.states.get(key(it.id, vorm))))
      .sort((a, b) => new Date(S.states.get(key(a.id, vorm)).volgende) - new Date(S.states.get(key(b.id, vorm)).volgende))
      .forEach(voegToe);
    return shuffle(rij);
  }

  // De volgende trede voor een zin: familie → signaal → twee stappen.
  // Een trede gaat pas open als de vorige minstens één keer goed was (bak ≥ 1).
  function volgendeTrede(it) {
    const ladder = ladderVan(it);
    for (let i = 0; i < ladder.length; i++) {
      const v = ladder[i];
      if (!geschikt(it, v)) continue;
      if (S.states.has(key(it.id, v))) continue;
      const vorige = ladder.slice(0, i).reverse().find((p) => geschikt(it, p));
      if (!vorige) return v;
      const st = S.states.get(key(it.id, vorige));
      return st && st.bak >= 1 ? v : null;
    }
    return null;
  }

  // Dagmix van ongeveer tien minuten: eerst herhalingen, dan nieuwe treden.
  // Nieuwe zinnen komen uit de eerste twee patronen (volgorde van index.json) die nog niet begonnen zijn.
  function bouwDagmix(aanvullen) {
    const items = itemsVan({});
    const gebruikt = new Set();
    const rij = [];
    let tijd = 0;
    const voegToe = (item, vorm, soort, grens) => {
      if (gebruikt.has(item.id) || tijd + DUUR[vorm] > grens) return;
      gebruikt.add(item.id);
      tijd += DUUR[vorm];
      rij.push({ item, vorm, soort });
    };

    const due = [];
    for (const it of items) for (const v of Object.keys(VORMEN)) {
      const st = S.states.get(key(it.id, v));
      if (geschikt(it, v) && isDue(st)) due.push({ it, v, t: new Date(st.volgende).getTime() });
    }
    const nieuw = [];
    const zonderFamilie = items.filter((it) => !it.structuur && !S.states.has(key(it.id, "familie")));
    const open = new Set(zonderFamilie.map((it) => it.set));
    const intro = [...S.content.sets.keys()].filter((pad) => open.has(pad)).slice(0, 2);
    for (const it of items) {
      const v = volgendeTrede(it);
      if (!v) continue;
      if (v === "familie" && !intro.includes(it.set)) continue;
      // les 2: een nieuwe opgave komt pas in de dagmix als je haar in de les hebt geoefend
      if (it.structuur && v === ladderVan(it)[0]) continue;
      nieuw.push({ it, v });
    }

    const herhaalGrens = nieuw.length ? HERHAAL_SEC : DAGMIX_SEC;
    due.sort((a, b) => a.t - b.t).forEach((d) => voegToe(d.it, d.v, "herhaling", herhaalGrens));

    // verder op de ladder gaat voor; nieuwe zinnen alleen als de leerstapel klein genoeg is
    const lerend = items.filter((it) => {
      const st = S.states.get(key(it.id, "familie"));
      return st && st.bak < 2;
    }).length;
    const MAX_NIEUW_FAMILIE = Math.max(0, MAX_LEREND - lerend);
    let familieNieuw = 0;
    const prio = (n) => ladderVan(n.it).length - ladderVan(n.it).indexOf(n.v);
    shuffle(nieuw).sort((a, b) => prio(a) - prio(b)).forEach((n) => {
      if (n.v === "familie" && familieNieuw >= MAX_NIEUW_FAMILIE) return;
      const voor = rij.length;
      voegToe(n.it, n.v, "nieuw", DAGMIX_SEC);
      if (rij.length > voor && n.v === "familie") familieNieuw++;
    });

    if (aanvullen) {
      const later = [];
      for (const it of items) for (const v of Object.keys(VORMEN)) {
        const st = S.states.get(key(it.id, v));
        if (st && !isDue(st) && geschikt(it, v)) later.push({ it, v, t: new Date(st.volgende).getTime() });
      }
      later.sort((a, b) => a.t - b.t).forEach((d) => voegToe(d.it, d.v, "extra", DAGMIX_SEC));
    }

    // herkennen eerst (opwarmen), reageren daarna
    const eerst = shuffle(rij.filter((r) => HERKENNEN.includes(r.vorm)));
    const dan = shuffle(rij.filter((r) => !HERKENNEN.includes(r.vorm)));
    return eerst.concat(dan);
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
    S.sessie = { titel, rij, i: 0, terug, resultaten: [], start: now() };
    startItem();
  }

  function startItem() {
    const s = S.sessie;
    const { item, vorm } = s.rij[s.i];
    s.huidig = {
      item, vorm, fase: "kies", stap: 1,
      getoond: !S.settings.bedenkEerst || ["familie", "signaal", "volgorde", "kern"].includes(vorm),
      start: now(), keuze: null, uitkomst: {}, vlagOpen: false,
      gemarkeerd: new Set(), geenSignaal: false,
      delen: vorm === "volgorde" ? volgordeDelen(item) : [], gelegd: [], kernKeuze: null,
      opties: vorm === "herken" ? herkenOpties(item)
        : vorm === "familie" ? familieOpties(item)
        : vorm === "signaal" || vorm === "volgorde" || vorm === "kern" ? []
        : vorm === "bouw" ? shuffle(item.stappen[0].opties)
        : shuffle(item.stap1.opties)
    };
    render();
  }

  function familieOpties(item) {
    const juist = S.content.patronen.get(item.patroon).familie;
    const lijst = S.content.index.families.map((f) => ({ code: f.code, tekst: f.naam }));
    lijst.push({ code: "-", tekst: "Geen patroon" });
    return lijst.map((o) => Object.assign(o, { type: o.code === juist ? "juist" : "fout" }));
  }

  function patroonInFamilieOpties(item) {
    const fam = S.content.patronen.get(item.patroon).familie;
    return shuffle([...S.content.patronen.values()].filter((p) => p.familie === fam))
      .map((p) => ({ type: p.naam === item.patroon ? "juist" : "fout", tekst: p.naam }));
  }

  function laatsteStap(h) {
    if (h.vorm === "herken" || h.vorm === "volgorde" || h.vorm === "kern") return true;
    if (h.vorm === "bouw") return h.stap === h.item.stappen.length;
    if ((h.vorm === "familie" || h.vorm === "signaal") && h.stap === 1) return h.item.patroon === "Geen patroon";
    return h.stap === 2;
  }

  // Een poging vastleggen (alle oefenvormen)
  function registreer(h, gekozen, goed, zekerheid, extra) {
    const poging = {
      user_id: S.user.id,
      item_id: h.item.id,
      oefenvorm: h.vorm,
      stap: h.stap,
      gekozen,
      goed,
      zekerheid: zekerheid || null,
      eerste_keer: eersteKeer(h.item.id, h.vorm, h.stap),
      duur_ms: Math.round(now() - h.start),
      patroon: h.item.patroon || h.item.structuur
    };
    S.attempts.unshift(Object.assign({ gemaakt_op: new Date().toISOString() }, poging));
    veilig(Store.addAttempt(poging));
    h.uitkomst["stap" + h.stap] = Object.assign({ goed, zekerheid: zekerheid || null, keuze: h.keuze }, extra || {});
    h.fase = "feedback";
    // Goed op een tussenstap: kort een vinkje, dan vanzelf door naar de volgende stap.
    h.autoDoor = goed && !laatsteStap(h);
    render();
    if (h.autoDoor) {
      const stap = h.stap;
      setTimeout(() => {
        const nu = S.sessie && S.sessie.huidig;
        if (S.view === "sessie" && nu === h && h.fase === "feedback" && h.stap === stap && h.autoDoor) volgende();
      }, AUTODOOR_MS);
    }
  }

  // Markeer het signaal: de aangetikte woorden beoordelen
  function controleerSignaal() {
    const h = S.sessie.huidig;
    const fout = app.querySelector("#signaalFout");
    if (!h.geenSignaal && h.gemarkeerd.size === 0) {
      fout.textContent = "Tik eerst een of meer woorden aan, of kies ‘Geen signaal’.";
      return;
    }
    const sig = new Set(h.item.signaalIdx);
    let goed, oordeel;
    if (sig.size === 0) {
      goed = h.geenSignaal;
      oordeel = goed ? "goed" : "mis";
    } else {
      const raak = [...h.gemarkeerd].filter((i) => sig.has(i)).length;
      const naast = [...h.gemarkeerd].filter((i) => !sig.has(i)).length;
      goed = raak > 0 && naast === 0;
      oordeel = goed ? "goed" : raak > 0 ? "deels" : "mis";
    }
    const gekozen = h.geenSignaal ? "geen signaal"
      : [...h.gemarkeerd].sort((a, b) => a - b).map((i) => h.item.woorden[i]).join(" ");
    registreer(h, gekozen, goed, null, { oordeel });
  }

  // Eerst de familie: een familie kiezen
  function kiesFamilie(code) {
    const h = S.sessie.huidig;
    const optie = h.opties.find((o) => o.code === code);
    h.keuze = optie.tekst;
    registreer(h, code, optie.type === "juist", null);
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

  function bevestig() {
    const h = S.sessie.huidig;
    const optie = h.opties.find((o) => o.tekst === h.keuze);
    const goed = optie.type === "juist";
    const gekozen = h.vorm === "tweestappen" || h.vorm === "bouw" ? optie.type
      : h.vorm === "familie" && h.stap === 1 ? optie.code
      : optie.tekst;
    registreer(h, gekozen, goed, null);
  }

  function rondItemAf(overslaan) {
    const s = S.sessie;
    const h = s.huidig;
    if (!overslaan) {
      const stappen = Object.values(h.uitkomst);
      const goed = stappen.every((u) => u.goed);
      const metZekerheid = stappen.filter((u) => u.zekerheid);
      const zeker = metZekerheid.length ? metZekerheid.every((u) => u.zekerheid === "zeker") : goed;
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
    if (laatsteStap(h)) { rondItemAf(false); return; }
    const opties = h.vorm === "tweestappen" ? shuffle(h.item.stap2.opties)
      : h.vorm === "bouw" ? shuffle(h.item.stappen[h.stap].opties)
      : h.vorm === "signaal" ? herkenOpties(h.item)
      : patroonInFamilieOpties(h.item);
    Object.assign(h, {
      stap: h.stap + 1, fase: "kies", keuze: null, vlagOpen: false, autoDoor: false,
      getoond: h.vorm === "tweestappen" || h.vorm === "bouw" ? !S.settings.bedenkEerst : true,
      start: now(), opties
    });
    render();
  }

  async function markeer(reden, toelichting) {
    const h = S.sessie.huidig;
    const f = { user_id: S.user.id, item_id: h.item.id, reden, toelichting: toelichting || null };
    S.flags.set(h.item.id, Object.assign({ gemaakt_op: new Date().toISOString() }, f));
    veilig(Store.setFlag(f));
    toast("Gemarkeerd. Deze opgave komt niet meer terug.");
    rondItemAf(true);
  }

  // ---------- les 2: structuren ----------
  // De delen van het modelantwoord (de juiste optie per stap), per deel twee bijna-goede zinnen,
  // en één zin die er niet in hoort. pos: plek in het antwoord; -1 = afleider; -2 = bijna goed.
  function volgordeDelen(item) {
    const labels = S.content.structuren[item.structuur].delen;
    const delen = [];
    item.stappen.forEach((st, i) => {
      delen.push({ id: "d" + i, pos: i, label: labels[i], tekst: st.opties.find((o) => o.type === "juist").tekst });
      st.opties.filter((o) => o.type === "bijna1" || o.type === "bijna2").forEach((o, j) => {
        delen.push({ id: "b" + i + "-" + j, pos: -2, deel: i, label: "Bijna goed · " + labels[i], tekst: o.tekst, uitleg: o.uitleg });
      });
    });
    if (item.afleider) delen.push({ id: "af", pos: -1, label: "Hoort er niet bij", tekst: item.afleider.tekst, uitleg: item.afleider.uitleg });
    return shuffle(delen);
  }

  function controleerVolgorde() {
    const h = S.sessie.huidig;
    const nodig = h.item.stappen.length;
    if (h.gelegd.length !== nodig) return;
    const delen = h.gelegd.map((id) => h.delen.find((d) => d.id === id));
    const goed = delen.every((d, i) => d.pos === i);
    const gekozen = delen.map((d) => (d.pos === -1 ? "afleider" : d.pos === -2 ? "bijna" : d.label)).join(" > ");
    registreer(h, gekozen, goed, null, {
      afleiderGekozen: delen.some((d) => d.pos === -1),
      bijnaGekozen: delen.some((d) => d.pos === -2)
    });
  }

  function kiesKern(i) {
    const h = S.sessie.huidig;
    h.kernKeuze = i;
    registreer(h, String(i), i === h.item.kernIdx, null);
  }

  function modelAntwoord(item) {
    return item.stappen.map((st) => st.opties.find((o) => o.type === "juist").tekst);
  }

  function structuurKaart(item) {
    const st = S.content.structuren[item.structuur];
    const delen = modelAntwoord(item).map((t, i) =>
      `<p><span class="klein">${esc(st.delen[i])}</span><br>${esc(t)}</p>`).join("");
    return `<div class="patroon">
      <p class="pnaam">${esc(st.volledig)}</p>
      <p class="klein">${esc(st.wanneer)}</p>
      ${delen}
      <p class="klein">Let op: ${esc(st.letop)}</p>
    </div>`;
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
    else if (v === "naslag") app.innerHTML = viewNaslag();
    else if (v === "overzicht") app.innerHTML = viewOverzicht();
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
    return Math.round((voortgang(lijst).beheerst / lijst.length) * 100);
  }

  // beheerst: de eindvorm (twee stappen of bouwen) staat in bak 3 of hoger,
  // dus minstens drie keer goed op verschillende momenten.
  // geoefend: de opgave is in minstens één oefenvorm goed gemaakt (bak 1 of hoger).
  function voortgang(lijst) {
    let beheerst = 0, geoefend = 0;
    for (const it of lijst) {
      const eind = S.states.get(key(it.id, eindvorm(it)));
      if (eind && eind.bak >= BEHEERST_BAK) beheerst++;
      if (Object.keys(VORMEN).some((v) => { const st = S.states.get(key(it.id, v)); return st && st.bak >= 1; })) geoefend++;
    }
    return { n: lijst.length, beheerst, geoefend };
  }

  function voortgangBalk(vg) {
    const pg = vg.n ? (vg.geoefend / vg.n) * 100 : 0, pb = vg.n ? (vg.beheerst / vg.n) * 100 : 0;
    return `<span class="vgbalk" aria-hidden="true"><span class="vg-geoefend" style="width:${pg.toFixed(1)}%"></span><span class="vg-beheerst" style="width:${pb.toFixed(1)}%"></span></span>`;
  }
  const vgTekst = (vg) => `${vg.beheerst} beheerst · ${vg.geoefend} geoefend · ${vg.n} opgaven`;

  function viewHome() {
    const t = dagmixTelling();
    const uur = new Date().getHours();
    const groet = uur < 12 ? "Goedemorgen" : uur < 18 ? "Goedemiddag" : "Goedenavond";
    const lessen = S.content.index.lessen.map((les) => {
      const items = itemsVan({ les: les.id });
      const vg = voortgang(items);
      return `<button class="rij lesrij" data-act="les" data-les="${esc(les.id)}">
        <span class="lesinfo"><span>${esc(les.titel)}</span>${voortgangBalk(vg)}<span class="klein">${vgTekst(vg)}</span></span><span class="pijl">›</span></button>`;
    }).join("");
    return `${demoBalk()}
    <header class="kop">
      <h1>${groet}</h1>
      <div class="kopknoppen">
        ${S.content.naslag ? `<button class="icoon" data-act="naslag" aria-label="Naslag">${svgBoek}</button>` : ""}
        <button class="icoon" data-act="analyse" aria-label="Analyse">${svgBalk}</button>
        <button class="icoon" data-act="instellingen" aria-label="Instellingen">${svgTand}</button>
      </div>
    </header>
    <section class="kaart dagmix">
      <h2>Dagmix</h2>
      <p class="meta">ca. ${t.min} min · ${t.due} herhalen · ${t.nieuw} nieuw</p>
      ${t.due + t.nieuw > 0
        ? `<button class="primair" data-act="dagmix">Start</button>`
        : `<p>Niets te herhalen vandaag.</p><button data-act="dagmixExtra">Toch oefenen</button>`}
    </section>
    <h3 class="label">Lessen</h3>
    <div class="lijst">${lessen}</div>
    ${S.content.naslag ? `<h3 class="label">Naslag</h3><div class="lijst"><button class="rij" data-act="overzicht">
      <span>Belangmodelvragen: alle patronen</span><span class="meta">tabel ›</span></button><button class="rij" data-act="naslag">
      <span>Spiekbrief: begrippen en afkortingen</span><span class="meta">per thema ›</span></button></div>` : ""}
    ${installPrompt && !geinstalleerd() ? `<div class="kaart installeer"><p>Zet de app op je telefoon, dan open je hem met één tik.</p><button data-act="installeer">Installeren</button></div>` : ""}`;
  }

  function viewLes() {
    const les = S.content.index.lessen.find((l) => l.id === S.lesId);
    const fam = new Map(S.content.index.families.map((f) => [f.code, f.naam]));
    const blokken = les.onderdelen.map((ond) => {
      const alle = ond.setData.flatMap((set) => set.items).filter((i) => !S.flags.has(i.id));
      const mix = `<div class="kaart dagmix">
          <div class="rijkop"><h3>${esc(ond.mixTitel || "Alle patronen door elkaar")}</h3><span class="meta">${vgTekst(voortgang(alle))}</span></div>
          <div class="lijst">${vormKnoppen("oefenOnderdeel", `data-ond="${esc(ond.id)}"`, alle)}</div></div>`;
      const perFamilie = new Map();
      for (const set of ond.setData) {
        const f = set.familie || "";
        if (!perFamilie.has(f)) perFamilie.set(f, []);
        perFamilie.get(f).push(set);
      }
      const families = ond.setData.length < 2 ? "" : [...perFamilie.keys()].sort().map((f) => {
        const sets = perFamilie.get(f).sort((a, b) => a.titel.localeCompare(b.titel, "nl")).map((set) => {
          const items = set.items.filter((i) => !S.flags.has(i.id));
          const open = S.openSet === set.pad;
          const vormen = open ? `<div class="lijst" style="margin-top:8px">${vormKnoppen("oefenSet", `data-set="${esc(set.pad)}"`, items)}</div>` : "";
          return `<div class="kaart setkaart">
            <button class="rij kaal" data-act="toggleSet" data-set="${esc(set.pad)}">
              <span>${esc(set.titel)}</span><span class="meta">${voortgang(items).geoefend}/${items.length} geoefend · ${voortgang(items).beheerst} beheerst ${open ? "▾" : "▸"}</span></button>${vormen}</div>`;
        }).join("");
        return `<h3 class="label">${f ? esc(fam.get(f) || f) : "Per structuur"}</h3>${sets}`;
      }).join("");
      return `<h3 class="label">${esc(ond.titel)}</h3>${mix}${families}`;
    }).join("");
    return `<header class="kop"><button class="terug" data-act="home">‹ Start</button></header>
      <h1>${esc(les.titel)}</h1>${blokken}`;
  }

  function vormKnoppen(act, attr, items) {
    return Object.entries(VORMEN).filter(([v]) => items.some((it) => geschikt(it, v))).map(([v, naam]) => {
      const lijst = items.filter((it) => geschikt(it, v));
      const due = lijst.filter((it) => isDue(S.states.get(key(it.id, v)))).length;
      const gezien = lijst.filter((it) => S.states.has(key(it.id, v))).length;
      const meta = due ? `${due} te herhalen` : `${gezien}/${lijst.length} gezien`;
      return `<button class="rij vormknop" data-act="${act}" ${attr} data-vorm="${v}">
        <span><span class="vnaam">${esc(naam)}</span><span class="klein">${esc(VORM_UITLEG[v])}</span></span>
        <span class="meta">${meta} ›</span></button>`;
    }).join("");
  }

  function zinMetWoorden(it, h, toonSignaal) {
    const sig = new Set(it.signaalIdx || []);
    const woorden = it.woorden.map((w, i) => {
      if (toonSignaal) {
        const gem = h.gemarkeerd.has(i), isSig = sig.has(i);
        const cls = gem && isSig ? "raak" : isSig ? "gemist" : gem ? "naast" : "";
        return `<span class="woord ${cls}">${esc(w)}</span>`;
      }
      return `<button class="woord ${h.gemarkeerd.has(i) ? "aan" : ""}" data-act="woord" data-i="${i}">${esc(w)}</button>`;
    }).join(" ");
    return `<blockquote class="zin woorden">${woorden}</blockquote>`;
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
    const eerste = `<p><span class="klein">Belangmodelvraag (tabel)</span><br>${esc(p.eersteVraag)}</p>`;
    const door = `<p><span class="klein">Door naar belang (tabel)</span><br>${esc(p.doorNaarBelang)}</p>`;
    const tabelvraag = stap === 1 ? eerste : stap === 2 ? door : eerste + door;
    return `<div class="patroon">
      <p class="pnaam">${esc(item.patroon)}${p.familie !== "-" ? ` <span class="klein">· ${esc(p.familieNaam)}</span>` : ""}</p>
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

  function vinkje() {
    return `<div class="vinkje" role="status" aria-label="Goed">
      <svg viewBox="0 0 52 52" width="72" height="72" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-16"/></svg>
    </div>`;
  }

  function viewSessie() {
    if (S.sessie.huidig.item.structuur) return viewSessieL2();
    const s = S.sessie, h = s.huidig, it = h.item;
    const voortgang = Math.round((s.i / s.rij.length) * 100);
    const v = h.vorm;
    const fb = h.fase === "feedback";
    const famNaam = (code) => (S.content.index.families.find((f) => f.code === code) || {}).naam || "";
    const p = S.content.patronen.get(it.patroon);

    let opdracht;
    if (v === "herken") opdracht = "Welk patroon hoor je?";
    else if (v === "tweestappen") opdracht = h.stap === 1 ? "Stap 1 · Wat is je eerste reactie?" : "Stap 2 · Wat zeg je nu?";
    else if (v === "familie") opdracht = h.stap === 1 ? "Stap 1 · In welke familie zit deze zin?" : `Stap 2 · Welk patroon binnen ${esc(famNaam(p.familie))}?`;
    else opdracht = h.stap === 1 ? "Stap 1 · Tik de woorden aan die het patroon verraden" : "Stap 2 · Welk patroon hoort bij dit signaal?";

    let context = `<blockquote class="zin">“${esc(it.zin)}”</blockquote>`;
    if (v === "tweestappen" && h.stap === 2) {
      const juist1 = it.stap1.opties.find((o) => o.type === "juist").tekst;
      context = `<div class="gesprek">
        <p class="ander">“${esc(it.zin)}”</p>
        <p class="jij">${esc(juist1)}</p>
        <p class="ander">“${esc(it.antwoord)}”</p></div>`;
    } else if (v === "signaal") {
      context = zinMetWoorden(it, h, fb || h.stap === 2);
    }

    let midden = "";
    if (v === "signaal" && h.stap === 1) {
      if (!fb) {
        midden = `<div class="knoppen">
            <button class="${h.geenSignaal ? "gekozen" : ""}" data-act="geenSignaal">Geen signaal</button>
            <button class="primair" data-act="controleer">Controleer</button>
          </div><p class="fout" id="signaalFout"></p>`;
      }
    } else if (v === "familie" && h.stap === 1 && !fb) {
      midden = `<div class="opties">${h.opties.map((o) =>
        `<button class="optie" data-act="familie" data-code="${esc(o.code)}">${esc(o.tekst)}</button>`).join("")}</div>`;
    } else if (h.fase === "kies" && !h.getoond) {
      midden = `<button class="bedenk" data-act="toon">${v === "herken" ? "Benoem eerst zelf het patroon." : "Bedenk eerst zelf wat je zou zeggen."}<br><span class="klein">Tik om de opties te tonen</span></button>`;
    } else {
      midden = `<div class="opties">${h.opties.map((o) => optieKnop(o, h)).join("")}</div>`;
    }

    let onder = "";
    if (fb && h.autoDoor) {
      onder = vinkje();
    } else if (fb) {
      const u = h.uitkomst["stap" + h.stap];
      const laatste = laatsteStap(h);
      let oordeel;
      if (v === "signaal" && h.stap === 1) {
        oordeel = u.oordeel === "goed" ? "Goed gemarkeerd."
          : u.oordeel === "deels" ? "Deels: je zag het signaal, maar markeerde ook woorden die er niet bij horen."
          : it.patroon === "Geen patroon" ? "Deze zin heeft geen signaalwoord." : "Het signaal zat ergens anders.";
      } else if (v === "familie" && h.stap === 1 && !laatste) {
        oordeel = u.goed ? `Goed: ${esc(famNaam(p.familie))}.` : `Het is ${esc(famNaam(p.familie))}.`;
      } else {
        oordeel = u.goed
          ? "Goed."
          : "Niet de beste keuze.";
      }
      const knopTekst = !laatste
        ? (v === "tweestappen" ? "Verder naar stap 2" : "Kies het patroon")
        : (s.i + 1 >= s.rij.length ? "Afronden" : "Volgende");
      let kaart = "";
      if (laatste) kaart = patroonKaart(it, v === "tweestappen" ? h.stap : 0);
      else if (v === "signaal") kaart = `<p class="meta">Groen omlijnd: signaal dat je miste. Rood: geen signaal.</p>`;
      onder = `<p class="oordeel ${u.goed ? "ok" : "nok"}">${oordeel}</p>
        ${kaart}
        ${h.vlagOpen ? vlagPaneel() : ""}
        <button class="primair vast" data-act="volgende">${knopTekst}</button>
        ${h.vlagOpen ? "" : `<button class="link" data-act="vlagOpen">Opgave onbruikbaar</button>`}`;
    }

    return `<header class="kop sessiekop">
        <button class="terug" data-act="stopSessie">‹ Stoppen</button>
        <span class="meta">${esc(VORM_KORT[v])} · ${s.i + 1}/${s.rij.length}</span>
      </header>
      <div class="balk"><span style="width:${voortgang}%"></span></div>
      <p class="opdracht">${opdracht}</p>
      ${context}${midden}${onder}`;
  }

  function viewSessieL2() {
    const s = S.sessie, h = s.huidig, it = h.item, v = h.vorm;
    const st = S.content.structuren[it.structuur];
    const voortgang = Math.round((s.i / s.rij.length) * 100);
    const fb = h.fase === "feedback";
    const n = it.stappen.length;

    let opdracht;
    if (v === "volgorde") opdracht = `${esc(st.volledig)} · Kies per deel de beste zin en leg de drie in volgorde. Er liggen ook bijna-goede zinnen en één zin die er niet bij hoort.`;
    else if (v === "kern") opdracht = "BLUF · Dit antwoord begraaft de kern. Tik de zin aan die vooraan hoort.";
    else opdracht = `${esc(st.naam)} · Stap ${h.stap} van ${n} · ${esc(st.stappen[h.stap - 1])}`;

    // de situatie en de vraag van de ander, en wat je in eerdere stappen al zei
    const eerder = v === "bouw" ? modelAntwoord(it).slice(0, h.stap - 1) : [];
    let context = `<p class="situatie">${esc(it.situatie)}</p>
      <div class="gesprek"><p class="ander">“${esc(it.zin)}”</p>
      ${eerder.length ? `<p class="jij">${eerder.map(esc).join(" ")}</p>` : ""}</div>`;

    let midden = "";
    if (v === "kern") {
      const zinnen = it.begraven.map((z, i) => {
        if (fb) {
          const cls = i === it.kernIdx ? (h.kernKeuze === i ? "raak" : "gemist") : h.kernKeuze === i ? "naast" : "";
          return `<span class="kzin ${cls}">${esc(z)}</span>`;
        }
        return `<button class="kzin" data-act="kernZin" data-i="${i}">${esc(z)}</button>`;
      }).join(" ");
      midden = `<p class="klein label">Je eerste versie van het antwoord</p><blockquote class="zin begraven">${zinnen}</blockquote>`;
    } else if (v === "volgorde") {
      const gelegd = h.gelegd.map((id) => h.delen.find((d) => d.id === id));
      if (!fb) {
        const plekken = gelegd.map((d, i) =>
          `<button class="deel gelegd" data-act="haalTerug" data-id="${esc(d.id)}"><span class="klein">${i + 1}</span> ${esc(d.tekst)}</button>`).join("");
        const leeg = Array.from({ length: n - gelegd.length }, (_, i) =>
          `<div class="deel leeg"><span class="klein">${gelegd.length + i + 1}</span></div>`).join("");
        const over = h.delen.filter((d) => !h.gelegd.includes(d.id)).map((d) =>
          `<button class="deel" data-act="deel" data-id="${esc(d.id)}" ${gelegd.length >= n ? "disabled" : ""}>${esc(d.tekst)}</button>`).join("");
        midden = `<div class="volgorde">${plekken}${leeg}</div>
          <p class="klein label">Tik aan om te leggen; tik een gelegd deel aan om het terug te halen.</p>
          <div class="opties">${over}</div>
          <button class="primair vast" data-act="controleerVolgorde" ${gelegd.length === n ? "" : "disabled"}>Controleer</button>`;
      } else {
        const af = h.delen.find((d) => d.pos === -1);
        const labels = st.delen;
        const jouw = gelegd.map((d, i) => {
          const ok = d.pos === i;
          const toelichting = ok ? "" : d.pos === -2
            ? `${esc(d.label)}: ${esc(d.uitleg)}`
            : d.pos === -1 ? `Hoort er niet bij: ${esc(d.uitleg)}`
            : `Goede zin, maar dit is ${esc(labels[d.pos])}; die hoort op plek ${d.pos + 1}.`;
          return `<div class="optie ${ok ? "goed" : "fout"}"><span>${ok ? "✓" : "✗"} ${esc(d.tekst)}</span>${toelichting ? `<span class="uitleg">${toelichting}</span>` : ""}</div>`;
        }).join("");
        // de juiste volgorde staat in de structuurkaart hieronder
        midden = `<p class="klein label">Jouw volgorde</p><div class="opties">${jouw}</div>
          ${af && !h.gelegd.includes(af.id) ? `<p class="klein label">Hoort er niet bij</p><div class="opties"><div class="optie neutraal"><span>${esc(af.tekst)}</span><span class="uitleg">${esc(af.uitleg)}</span></div></div>` : ""}`;
      }
    } else if (h.fase === "kies" && !h.getoond) {
      midden = `<button class="bedenk" data-act="toon">Bedenk eerst zelf wat je zegt bij ‘${esc(st.delen[h.stap - 1])}’.<br><span class="klein">Tik om de opties te tonen</span></button>`;
    } else {
      midden = `<div class="opties">${h.opties.map((o) => optieKnop(o, h)).join("")}</div>`;
    }

    let onder = "";
    if (fb && h.autoDoor) {
      onder = vinkje();
    } else if (fb) {
      const u = h.uitkomst["stap" + h.stap];
      const laatste = laatsteStap(h);
      let oordeel;
      if (v === "volgorde") oordeel = u.goed ? "Goed gekozen en goed gelegd."
        : u.afleiderGekozen ? "Er zit een zin tussen die niet in deze structuur hoort."
        : u.bijnaGekozen ? "Je koos een bijna-goede zin. Lees bij het kruisje wat eraan schort."
        : "Je koos de goede zinnen, maar de volgorde klopt nog niet.";
      else if (v === "kern") oordeel = u.goed ? "Goed: dat is de kern. Die zet je vooraan, met de voorwaarde erin." : "De kern zat in een andere zin: het antwoord op de vraag, met de voorwaarde erin.";
      else oordeel = u.goed ? "Goed." : "Niet de beste keuze.";
      const knopTekst = !laatste ? `Verder naar stap ${h.stap + 1}` : (s.i + 1 >= s.rij.length ? "Afronden" : "Volgende");
      const kaart = laatste ? structuurKaart(it) : "";
      onder = `<p class="oordeel ${u.goed ? "ok" : "nok"}">${oordeel}</p>
        ${kaart}
        ${h.vlagOpen ? vlagPaneel() : ""}
        <button class="primair vast" data-act="volgende">${knopTekst}</button>
        ${h.vlagOpen ? "" : `<button class="link" data-act="vlagOpen">Opgave onbruikbaar</button>`}`;
    }

    return `<header class="kop sessiekop">
        <button class="terug" data-act="stopSessie">‹ Stoppen</button>
        <span class="meta">${esc(VORM_KORT[v])} · ${s.i + 1}/${s.rij.length}</span>
      </header>
      <div class="balk"><span style="width:${voortgang}%"></span></div>
      <p class="opdracht">${opdracht}</p>
      ${context}${midden}${onder}`;
  }

  function viewEinde() {
    const r = S.sessie.resultaten;
    const goed = r.filter((x) => x.goed).length;
    return `<section class="einde">
      <h1>Ronde klaar</h1>
      <div class="cijfers">
        <div class="cijfer"><span class="klein">Goed</span><strong>${goed} / ${r.length}</strong></div>
      </div>
      <p class="meta">Wat je fout had, komt over tien minuten terug in de dagmix.</p>
      <button class="primair" data-act="home">Naar start</button>
    </section>`;
  }

  function viewAnalyse() {
    const items = [...S.content.items.values()];
    const beheerst = items.filter((it) => {
      const st = S.states.get(key(it.id, eindvorm(it)));
      return st && st.bak >= BEHEERST_BAK;
    }).length;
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
      const toon = (S.content.structuren[naam] || {}).naam || naam;
      return `<div class="prij"><div class="rijkop"><span>${esc(toon)} ${status}</span><span class="meta">${p.goed}/${p.n}</span></div>
        <div class="balk klein"><span style="width:${pct}%"></span></div></div>`;
    }).join("") || `<p class="meta">Nog geen gegevens.</p>`;

    // verwarring bij herkennen
    const verw = new Map();
    for (const a of S.attempts) {
      const patroonKeuze = a.oefenvorm === "herken" || ((a.oefenvorm === "familie" || a.oefenvorm === "signaal") && a.stap === 2);
      if (!patroonKeuze || a.goed) continue;
      const k = a.patroon + " → " + a.gekozen;
      verw.set(k, (verw.get(k) || 0) + 1);
    }
    const verwRijen = [...verw.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
      .map(([k, n]) => `<div class="rij statisch"><span>${esc(k)}</span><span class="meta">${n}×</span></div>`).join("")
      || `<p class="meta">Nog geen verwarring gemeten.</p>`;

    const famMis = new Map();
    for (const a of S.attempts) {
      if (a.oefenvorm !== "familie" || a.stap !== 1 || a.goed) continue;
      const juist = (S.content.patronen.get(a.patroon) || {}).familie || "?";
      const fn = (c) => (S.content.index.families.find((f) => f.code === c) || {}).naam || c;
      const k = `${a.patroon} (${fn(juist)}) → ${a.gekozen === "-" ? "geen patroon" : fn(a.gekozen)}`;
      famMis.set(k, (famMis.get(k) || 0) + 1);
    }
    const famRijen = [...famMis.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
      .map(([k, n]) => `<div class="rij statisch"><span>${esc(k)}</span><span class="meta">${n}×</span></div>`).join("")
      || `<p class="meta">Nog geen fouten in de familiekeuze.</p>`;
    const sigTel = { goed: 0, deels: 0, mis: 0 };
    for (const a of S.attempts) {
      if (a.oefenvorm !== "signaal" || a.stap !== 1) continue;
      if (a.goed) sigTel.goed++;
      else {
        const it = S.content.items.get(a.item_id);
        const sig = new Set(it && it.signaalIdx ? it.signaalIdx.map((i) => it.woorden[i]) : []);
        const raak = a.gekozen.split(" ").some((w) => sig.has(w));
        raak ? sigTel.deels++ : sigTel.mis++;
      }
    }

    // keuzes bij twee stappen
    const fout = S.attempts.filter((a) => (a.oefenvorm === "tweestappen" || a.oefenvorm === "bouw") && !a.goed);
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
        <div class="cijfer"><span class="klein">Gemarkeerd</span><strong>${S.flags.size}</strong></div>
      </div>
      <p class="meta">Beheerst: de laatste stap (twee stappen bij les 1, bouwen bij les 2) is drie keer op rij goed gemaakt (een fout zet de teller terug op nul). Geoefend: in minstens één oefenvorm goed gemaakt.</p>
      <h3 class="label">Nieuwe zinnen per patroon</h3>
      <p class="meta">Alleen de eerste keer dat je een zin ziet telt mee. Beheerst: 4 van de laatste 5 goed.</p>
      ${patroonRijen}
      <h3 class="label">Vaakst verward (patroon kiezen)</h3>
      ${verwRijen}
      <h3 class="label">Familie gemist</h3>
      ${famRijen}
      <h3 class="label">Signaal markeren</h3>
      <div class="rij statisch"><span>Raak</span><span class="meta">${sigTel.goed}×</span></div>
      <div class="rij statisch"><span>Deels (te veel woorden)</span><span class="meta">${sigTel.deels}×</span></div>
      <div class="rij statisch"><span>Mis</span><span class="meta">${sigTel.mis}×</span></div>
      <h3 class="label">Twee stappen en bouwen: soort fout</h3>
      <div class="rij statisch"><span>Bijna goed gekozen</span><span class="meta">${bijna}×</span></div>
      <div class="rij statisch"><span>Misgreep gekozen</span><span class="meta">${mis}×</span></div>
      <h3 class="label">Onbruikbare opgaven</h3>
      ${vlaggen ? `<button data-act="kopieerVlaggen">Kopieer lijst</button>${vlaggen}` : `<p class="meta">Geen opgaven gemarkeerd.</p>`}`;
  }

  // ---------- naslag (spiekbrief per thema) ----------
  function naslagKaart(k, open) {
    const meta = [k.bron, k.les ? "les " + k.les : ""].filter(Boolean).join(" · ");
    return `<details class="nkaart" ${open ? "open" : ""}><summary>${esc(k.term)}</summary>
      <div class="nbody"><p>${esc(k.kern)}</p>
      ${k.wanneer ? `<div class="nwanneer"><p class="klein">Wanneer</p><p>${esc(k.wanneer)}</p></div>` : ""}
      ${k.punten ? `<ul>${k.punten.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
      ${k.zin ? `<p class="nzin">${esc(k.zin)}</p>` : ""}
      ${k.voorbeelden ? `<div class="nvbs"><p class="klein">${esc(k.voorbeeldenLabel || "Voorbeelden")}</p><ul>${k.voorbeelden.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
      ${k.voorbeeld ? `<div class="nvb"><p class="klein">${esc(k.voorbeeld.label)}</p><p>${esc(k.voorbeeld.tekst)}</p></div>` : ""}
      ${meta ? `<p class="klein">${esc(meta)}</p>` : ""}</div></details>`;
  }

  function naslagLijst() {
    const q = (S.naslagZoek || "").trim().toLowerCase();
    const themas = S.content.naslag.themas;
    if (q) {
      const hits = [];
      for (const t of themas) for (const k of t.kaarten) {
        const tekst = [k.term, k.kern, k.wanneer || "", (k.punten || []).join(" "), k.zin || "", (k.voorbeelden || []).join(" "), k.voorbeeld ? k.voorbeeld.tekst : "", k.bron || ""].join(" ").toLowerCase();
        if (tekst.includes(q)) hits.push({ t, k });
      }
      if (!hits.length) return `<p class="meta">Niets gevonden voor ‘${esc(S.naslagZoek)}’.</p>`;
      return hits.map(({ t, k }) => `<p class="klein ntag">${esc(t.titel)}</p>${naslagKaart(k, hits.length <= 3)}`).join("");
    }
    return themas.map((t) => `<details class="nthema" ${S.naslagOpen === t.id ? "open" : ""} data-thema="${esc(t.id)}">
        <summary><span>${esc(t.titel)}</span><span class="meta">${t.kaarten.length}</span></summary>
        <p class="meta">${esc(t.intro)}</p>
        ${t.kaarten.map((k) => naslagKaart(k, false)).join("")}
      </details>`).join("");
  }

  function viewNaslag() {
    return `<header class="kop"><button class="terug" data-act="home">‹ Start</button></header>
      <h1>Naslag</h1>
      <button class="rij" data-act="overzicht" style="margin-bottom:12px"><span>Belangmodelvragen: alle patronen in één tabel</span><span class="pijl">›</span></button>
      <input type="search" id="naslagZoek" placeholder="Zoek, bijv. VVV, rookgordijn of draaivraag" value="${esc(S.naslagZoek || "")}" autocomplete="off">
      <div id="naslagLijst" class="naslag">${naslagLijst()}</div>`;
  }

  // ---------- overzicht belangmodelvragen (tabel per familie) ----------
  function cel(t) {
    // ‘Bewijs: … · Namens: …’ en ‘Erkennen, dan: …’ op aparte regels
    return String(t || "").split(" · ").map(esc).join("<br>");
  }
  function viewOverzicht() {
    const pats = [...S.content.patronen.values()];
    const toonVerbergt = !!S.settings.toonVerbergt;
    const rijen = (lijst) => lijst.map((p) => `<tr>
        <th scope="row"><span class="opnaam">${esc(p.naam)}</span><span class="opherken">${cel(p.herken)}</span>
          ${toonVerbergt ? `<span class="opverbergt">Verbergt vaak: ${cel(p.verbergt)}</span>` : ""}</th>
        <td>${cel(p.eersteVraag)}</td><td>${cel(p.doorNaarBelang)}</td></tr>`).join("");
    const kop = `<thead><tr><th scope="col">Patroon · herken je aan</th><th scope="col">Belangmodelvraag</th><th scope="col">Door naar belang</th></tr></thead>`;
    const fams = S.content.index.families.map((f) => {
      const lijst = pats.filter((p) => p.familie === f.code);
      return `<section class="opfam">
        <h3>${esc(f.code)} · ${esc(f.naam)}${f.kern ? ` <span class="klein">— ${esc(f.kern)}</span>` : ""}</h3>
        ${f.richting ? `<p class="klein oprichting">Richting: ${esc(f.richting)}</p>` : ""}
        <div class="optabel"><table>${kop}<tbody>${rijen(lijst)}</tbody></table></div></section>`;
    }).join("");
    const geen = pats.filter((p) => p.familie === "-");
    return `<header class="kop"><button class="terug" data-act="home">‹ Start</button><button class="terug" data-act="naslag">Naslag ›</button></header>
      <h1>Belangmodelvragen</h1>
      <p class="meta">Herken het signaal, stel de belangmodelvraag, vraag dan door naar het belang. Bij emotie of een besluit eerst erkennen. Vraag waarvoor, niet waarom.</p>
      <label class="schakel"><input type="checkbox" id="toonVerbergt" ${toonVerbergt ? "checked" : ""}><span>Toon ook wat het patroon vaak verbergt</span></label>
      ${fams}
      ${geen.length ? `<section class="opfam"><h3>Geen patroon</h3><div class="optabel"><table>${kop}<tbody>${rijen(geen)}</tbody></table></div></section>` : ""}
      <div class="nvb"><p class="klein">Altijd bruikbaar</p><p>“Wat zou dat je opleveren?” — “Wat is daar voor jou belangrijk aan?” — het woord van de ander terug als vraag.</p></div>`;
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
      <p class="meta versie">Versie ${APP_VERSIE}</p>`;
  }

  const svgBoek = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 19.5V5a2 2 0 0 1 2-2h14v15H6a2 2 0 0 0-2 2zm0 0A2 2 0 0 0 6 22h14v-4"/></svg>`;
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
      case "naslag": S.view = "naslag"; render(); break;
      case "overzicht": S.view = "overzicht"; render(); break;
      case "instellingen": S.view = "instellingen"; render(); break;
      case "dagmix":
        S.view = "sessie";
        startSessie("Dagmix", bouwDagmix(false), "home");
        if (!S.sessie) { S.view = "home"; render(); }
        break;
      case "dagmixExtra":
        S.view = "sessie";
        startSessie("Dagmix", bouwDagmix(true), "home");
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
      case "kies": if (h.fase === "kies") { h.keuze = el.dataset.tekst; bevestig(); } break;
      case "woord":
        if (h.fase !== "kies") break;
        { const i = Number(el.dataset.i); h.gemarkeerd.has(i) ? h.gemarkeerd.delete(i) : h.gemarkeerd.add(i); }
        h.geenSignaal = false; render(true); break;
      case "geenSignaal":
        if (h.fase !== "kies") break;
        h.geenSignaal = !h.geenSignaal; if (h.geenSignaal) h.gemarkeerd.clear(); render(true); break;
      case "controleer": if (h.fase === "kies") controleerSignaal(); break;
      case "familie": if (h.fase === "kies") kiesFamilie(el.dataset.code); break;
      case "deel":
        if (h.fase === "kies" && h.gelegd.length < h.item.stappen.length) { h.gelegd.push(el.dataset.id); render(true); }
        break;
      case "haalTerug":
        if (h.fase === "kies") { h.gelegd = h.gelegd.filter((id) => id !== el.dataset.id); render(true); }
        break;
      case "controleerVolgorde": if (h.fase === "kies") controleerVolgorde(); break;
      case "kernZin": if (h.fase === "kies") kiesKern(Number(el.dataset.i)); break;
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

  app.addEventListener("toggle", (e) => {
    const d = e.target;
    if (d.classList && d.classList.contains("nthema") && d.open) S.naslagOpen = d.dataset.thema;
  }, true);

  app.addEventListener("change", (e) => {
    if (e.target.id === "bedenkEerst") { S.settings.bedenkEerst = e.target.checked; saveSettings(); }
    if (e.target.id === "toonVerbergt") { S.settings.toonVerbergt = e.target.checked; saveSettings(); render(true); }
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
    if (e.target.id === "naslagZoek") {
      S.naslagZoek = e.target.value;
      app.querySelector("#naslagLijst").innerHTML = naslagLijst();
      return;
    }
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
      if (S.content.index.minApp && nieuwer(S.content.index.minApp, APP_VERSIE)) {
        app.innerHTML = `<section class="einde"><h1>Nieuwe versie beschikbaar</h1>
          <p class="meta">De oefeningen zijn bijgewerkt, maar deze app is nog versie ${esc(APP_VERSIE)}. Laad de nieuwe versie.</p>
          <button class="primair" onclick="location.reload()">Opnieuw laden</button>
          <p class="meta">Helpt dat niet? Sluit de app helemaal af (ook uit de lijst met recente apps) en open hem opnieuw.</p></section>`;
        return;
      }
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
  window.__oefenapp = { S, plan, bouwRij, bouwDagmix, herkenOpties, volgendeTrede, geschikt };
})();
