// The one tab a person works in. Every page they decide on stays connected to the agent that made
// it: once they send, it says what the agent does until there is something new to look at, and then
// the same tab goes to it. Nothing is opened over what they have, and nothing they wrote is lost.

export const liveCss = `
  @view-transition { navigation: auto; }
  ::view-transition-old(root), ::view-transition-new(root) { animation-duration: 180ms; }
  /* Sent: the key turns while the agent works, and the page rests. */
  .tool .spin { width: 13px; height: 13px; flex: none; border-radius: 50%; border: 2px solid currentColor; border-right-color: transparent; animation: spin 700ms linear infinite; } @keyframes spin { to { rotate: 1turn; } }
  .tool .send:has(.spin) { background: var(--key); color: var(--text); opacity: 1; cursor: progress; }
  .tool .who { overflow: hidden; } .tool .doing { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .tool.working .who { white-space: normal; display: block; line-height: 1.4; }
  .tool.working .face i { animation: think 1.8s ease-in-out infinite; background: var(--you); } .tool.working .face i:nth-child(3n + 2) { animation-delay: 150ms; } .tool.working .face i:nth-child(3n) { animation-delay: 300ms; } @keyframes think { 50% { opacity: 0.35; } }
  .tool.working :is(.table, .stack) { opacity: 0.6; transition: opacity 200ms ease; } .tool.working :is(.table, .stack):is(:hover, :focus-within) { opacity: 1; }
  .tool .call { justify-self: start; }
  @media (prefers-reduced-motion: reduce) { @view-transition { navigation: none; } .tool .spin { animation-duration: 2.4s; } .tool.working .face i { animation: none; } }`;

/**
 * `follow(page)`, for a page's own script. The page gives:
 *   tool, send, doing, said: its card's elements;
 *   label(): what the key says when nothing is sent;
 *   dirty(): whether there is something here they did and haven't sent;
 *   offer(go): shows that the next page is ready, when there is; `go` takes them to it;
 *   leave(): called before the tab goes, to keep what is to be kept;
 *   quiet(): called when the agent has said nothing for long;
 *   done(): called when it says that nothing is left to do.
 * It gives back `sending()`, `sent(heard)` and `again()`, for when each happens on the page.
 */
export const liveScript = `
  const follow = (page) => {
    const { tool, send, doing, said } = page, name = document.title;
    const live = location.protocol.startsWith("http") && parent === window;
    const SENT = "cutside-sent-" + location.pathname + document.lastModified, CAME = "cutside-came";
    let sent = false, told = true, state = null, came = 0, lost = 0, hushed = false, next = null, led = false, spoke = false, over = false, since = Date.now();
    // Cut short by the next page, a transition says so as an error no one needs.
    for (const on of ["pageswap", "pagereveal"]) addEventListener(on, (e) => { const t = e.viewTransition; if (t) for (const p of [t.ready, t.finished, t.updateCallbackDone]) p.catch(() => {}); });
    // Come here by itself, the page lets a press meant for the one before go by.
    let brought = false;
    try { if (Date.now() - Number(sessionStorage.getItem(CAME)) < 8000) { brought = true; document.body.inert = true; setTimeout(() => { document.body.inert = false; }, 600); } sessionStorage.removeItem(CAME); } catch {}
    const spin = (label) => { const s = document.createElement("span"); s.className = "spin"; s.setAttribute("aria-hidden", "true"); send.replaceChildren(s, label); send.disabled = true; };
    const say = (t) => { if (said.textContent !== t) { said.textContent = t; said.className = "said"; } };
    const long = (ms) => { const m = Math.floor(ms / 60000); return m < 1 ? "" : m === 1 ? "1 minute so far. " : m + " minutes so far. "; };
    // They can leave: the computer tells them when it is their turn, if they said so once.
    const calls = live && "Notification" in window, call = document.createElement("button");
    call.type = "button"; call.className = "key small call"; call.textContent = "Tell me when it’s my turn"; call.hidden = true; said.after(call);
    call.onclick = async () => { try { const r = await Notification.requestPermission(); call.textContent = r === "granted" ? "You’ll get a notification" : "Your browser doesn’t allow it"; call.disabled = true; } catch { call.hidden = true; } };
    const ring = (t) => { if (!calls || !document.hidden || Notification.permission !== "granted") return; try { const n = new Notification(t, { body: name, tag: "cutside" }); n.onclick = () => { window.focus(); n.close(); }; } catch {} };
    const title = (t) => { if (document.title !== t) document.title = t; };
    const isDone = (s) => Boolean(s && s.done);
    const paint = () => {
      const ended = isDone(state);
      if (ended !== over) { over = ended; if (over) { if (page.done) page.done(); if (sent) ring("Your film is ready"); } }
      // Nothing sent from here, as when they asked for the final video in the chat: it still tells
      // what the agent does meanwhile, and what it made.
      call.hidden = !(calls && (call.disabled || Notification.permission === "default") && sent && !next && !isDone(state));
      if (!sent) {
        const news = state && state.done ? "done" : state && state.running && !state.here && state.text ? "works" : "";
        if (news) { doing.textContent = state.text; say(news === "done" || state.detail ? state.detail : ""); }
        else if (spoke) { doing.textContent = "is waiting for you"; say(""); }
        spoke = Boolean(news);
        return;
      }
      // Back on a page from before, with the agent waiting further on: this leads there again. Just
      // sent again, it is the agent that comes back to it.
      const further = state && Date.now() - since > 3000 ? state.further : null;
      if (further && !next) { next = () => location.assign(further); led = true; page.offer(() => next()); }
      else if (led && !further) { next = null; led = false; const card = tool.querySelector(".fresh:not(.made)"); if (card) card.remove(); }
      // The next page is ready and waits for them: nothing here works any more.
      if (next) { tool.classList.remove("working"); send.textContent = "Sent"; send.disabled = true; doing.textContent = led ? "waits for you further on" : "has it"; title(led ? name : "● " + name); return say(""); }
      const gone = !ended && lost && Date.now() - lost > 6000, past = Date.now() - came;
      const works = !gone && (told || (state && state.running)) && !ended;
      tool.classList.add("sent"); tool.classList.toggle("working", works);
      if (works) spin("Working"); else { send.textContent = "Sent"; send.disabled = true; }
      title(works ? "Working… " + name : ended && document.hidden ? "● " + name : name);
      if (gone) { doing.textContent = "isn't connected"; return say("What you sent is saved. Open your agent again and tell it to go on: this page follows by itself."); }
      if (ended) { doing.textContent = state.text; return say(state.detail); }
      if (!works) { doing.textContent = "has it saved"; return say("Your agent isn't waiting on this page. Tell it in the chat to go on."); }
      const quiet = state && !state.running ? state.quiet + past : 0;
      doing.textContent = state && state.text && !state.waits ? state.text : "is on it";
      if (quiet > 300000) { if (!hushed) { hushed = true; if (page.quiet) page.quiet(); } return say("Nothing new for " + Math.floor(quiet / 60000) + " minutes. Look at the chat: your agent may need something from you there."); }
      hushed = false;
      say((state && state.detail ? state.detail + ". " : state && !state.waits ? long(Date.now() - since) : "") + "What comes next opens here by itself.");
    };
    if (live) {
      // Which version of the page this is: when it was made, as the server says it.
      const events = new EventSource("live?at=" + (Math.floor(Date.parse(document.lastModified) / 1000) || 0));
      events.addEventListener("open", () => { lost = 0; paint(); });
      events.addEventListener("error", () => { lost = lost || Date.now(); });
      events.addEventListener("state", (e) => {
        state = JSON.parse(e.data); came = Date.now(); lost = 0;
        // Sent before this tab was reloaded.
        if (state.answered && !sent && !page.dirty()) { sent = true; try { since = Number(sessionStorage.getItem(SENT)) || since; } catch {} told = state.running || state.waits || state.quiet < 120000; }
        if (state.running || state.waits) told = true;
        paint();
      });
      events.addEventListener("show", (e) => {
        const { url } = JSON.parse(e.data);
        const go = () => { if (page.leave) page.leave(); try { sessionStorage.setItem(CAME, String(Date.now())); } catch {} events.close(); if (url === location.origin + location.pathname) location.reload(); else location.assign(url); };
        // What they are in the middle of is theirs: the next page waits for them to say so.
        if (!page.dirty()) return go();
        next = go; page.offer(() => next()); paint();
        if (document.hidden) { title("● " + name); ring("It’s your turn"); }
      });
      setInterval(paint, 1000);
      // Back to a page the browser had put away: it is connected again.
      addEventListener("pageshow", (e) => { if (e.persisted) location.reload(); });
      // It came while they were somewhere else: the tab says so until they look.
      if (document.hidden) {
        title("● Your turn: " + name); if (brought) ring("It’s your turn");
        document.addEventListener("visibilitychange", () => { if (!document.hidden && document.title.startsWith("●")) title(name); });
      }
    }
    return {
      sending() { spin("Sending"); },
      sent(heard) { sent = true; told = heard !== false; since = Date.now(); try { sessionStorage.setItem(SENT, String(since)); } catch {} if (state) { state = { ...state, text: "", detail: "", ago: 0, quiet: 0, waits: false, done: false }; came = Date.now(); } paint(); if (!live) { tool.classList.remove("working"); doing.textContent = "has it"; send.textContent = "Sent"; say(""); } },
      again() { sent = false; tool.classList.remove("sent", "working"); send.textContent = page.label(); title(name); doing.textContent = this.now("is waiting for you"); },
      /** What to say of the agent while nothing is sent: what it does, when it isn't waiting here. */
      now(waiting) { return state && !state.here && state.running && state.text ? state.text : waiting; },
      get isSent() { return sent; },
    };
  };`;
