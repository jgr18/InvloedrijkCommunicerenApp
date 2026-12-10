// Gegevenslaag. Werkt met Supabase, of in demomodus met de opslag van de browser.
(function () {
  const cfg = window.APP_CONFIG || {};
  const demo = !cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY;

  function supabaseStore() {
    const sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true }
    });
    const fail = (error) => { if (error) throw error; };

    return {
      demo: false,
      async currentUser() {
        const { data } = await sb.auth.getSession();
        return data.session ? data.session.user : null;
      },
      async signIn(email, password) {
        const { data, error } = await sb.auth.signInWithPassword({ email, password });
        fail(error);
        return data.user;
      },
      async signOut() { await sb.auth.signOut(); },
      async loadAll() {
        const [st, fl, at] = await Promise.all([
          sb.from("itemstatus").select("*"),
          sb.from("onbruikbaar").select("*"),
          sb.from("oefenpogingen").select("*").order("gemaakt_op", { ascending: false }).limit(3000)
        ]);
        fail(st.error); fail(fl.error); fail(at.error);
        return { states: st.data, flags: fl.data, attempts: at.data };
      },
      async addAttempt(a) {
        const { error } = await sb.from("oefenpogingen").insert(a);
        fail(error);
      },
      async saveState(s) {
        const { error } = await sb.from("itemstatus").upsert(s, { onConflict: "user_id,item_id,oefenvorm" });
        fail(error);
      },
      async setFlag(f) {
        const { error } = await sb.from("onbruikbaar").upsert(f, { onConflict: "user_id,item_id" });
        fail(error);
      },
      async removeFlag(userId, itemId) {
        const { error } = await sb.from("onbruikbaar").delete().eq("user_id", userId).eq("item_id", itemId);
        fail(error);
      }
    };
  }

  function demoStore() {
    const KEY = "oefenapp-demo";
    const read = () => {
      try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; }
    };
    const write = (d) => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* vol of geblokkeerd */ } };
    const db = () => read() || { user: null, states: [], flags: [], attempts: [] };

    return {
      demo: true,
      async currentUser() { return db().user; },
      async signIn(email) {
        const d = db();
        d.user = { id: "demo-gebruiker", email: email || "demo@voorbeeld.nl" };
        write(d);
        return d.user;
      },
      async signOut() { const d = db(); d.user = null; write(d); },
      async loadAll() { const d = db(); return { states: d.states, flags: d.flags, attempts: d.attempts }; },
      async addAttempt(a) {
        const d = db();
        d.attempts.unshift(Object.assign({ gemaakt_op: new Date().toISOString() }, a));
        d.attempts = d.attempts.slice(0, 3000);
        write(d);
      },
      async saveState(s) {
        const d = db();
        const i = d.states.findIndex((x) => x.item_id === s.item_id && x.oefenvorm === s.oefenvorm);
        if (i >= 0) d.states[i] = s; else d.states.push(s);
        write(d);
      },
      async setFlag(f) {
        const d = db();
        d.flags = d.flags.filter((x) => x.item_id !== f.item_id);
        d.flags.push(Object.assign({ gemaakt_op: new Date().toISOString() }, f));
        write(d);
      },
      async removeFlag(userId, itemId) {
        const d = db();
        d.flags = d.flags.filter((x) => x.item_id !== itemId);
        write(d);
      }
    };
  }

  window.Store = demo ? demoStore() : supabaseStore();
})();
