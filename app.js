// OLX Engine frontend — Timișoara / Timiș. State lives in the URL.

const $ = (id) => document.getElementById(id);

const state = {
  q: "",
  where: "city",
  cat: "",
  min: "",
  max: "",
  band: "",
  state: "",
  region: "",
  business: false,
  sort: "relevance",
  page: 1,
};

const els = {
  form: $("search"),
  q: $("q"),
  chips: $("chips"),
  catList: $("catList"),
  bandList: $("bandList"),
  stateList: $("stateList"),
  regionList: $("regionList"),
  min: $("min"),
  max: $("max"),
  business: $("business"),
  reset: $("reset"),
  sort: $("sort"),
  grid: $("grid"),
  empty: $("empty"),
  emptyBody: $("emptyBody"),
  pager: $("pager"),
  active: $("active"),
  title: $("resultsTitle"),
  results: $("results"),
  bigCount: $("bigCount"),
  bigUnit: $("bigUnit"),
  panelNote: $("panelNote"),
  statLow: $("statLow"),
  statCities: $("statCities"),
  statCitiesLabel: $("statCitiesLabel"),
  statBiz: $("statBiz"),
  regionBlock: $("regionBlock"),
  footNote: $("footNote"),
  sheet: $("sheet"),
  sheetBody: $("sheetBody"),
  sheetClose: $("sheetClose"),
  sheetBackdrop: $("sheetBackdrop"),
};

const BANDS = {
  "<100": [null, 99],
  "100–300": [100, 300],
  "300–700": [300, 700],
  "700–1.500": [700, 1500],
  "1.500–4.000": [1500, 4000],
  "4.000–12.000": [4000, 12000],
  "12.000+": [12000, null],
};

const nf = new Intl.NumberFormat("ro-RO");

function money(v, currency = "RON") {
  if (v == null) return "Preț nespecificat";
  if (v === 0) return "Gratuit";
  return `${nf.format(v)} ${currency === "EUR" ? "€" : "lei"}`;
}

/** Amounts in lei with no decimals, for the analysis panel. */
function lei(v) {
  return v == null ? "—" : `${nf.format(Math.round(v))} lei`;
}

function when(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const days = Math.round((Date.now() - d.getTime()) / 86400000);
  if (days <= 0) return "azi";
  if (days === 1) return "ieri";
  if (days < 31) return `${days} zile`;
  return d.toLocaleDateString("ro-RO", { day: "numeric", month: "short" });
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
  );
}

/* ---------- url ---------- */

function readUrl() {
  const p = new URLSearchParams(location.search);
  for (const key of ["q", "cat", "band", "state", "region"]) state[key] = p.get(key) || "";
  const w = p.get("where");
  state.where = w === "timis" ? "timis" : "city";
  // A locality filter makes no sense inside Timișoara alone; drop stale links.
  if (state.where === "city") state.region = "";
  state.min = p.get("min") || "";
  state.max = p.get("max") || "";
  state.sort = p.get("sort") || "relevance";
  state.business = p.get("business") === "1";
  state.page = Math.max(1, Number(p.get("page")) || 1);
}

function writeUrl(push = true) {
  const p = new URLSearchParams();
  if (state.q) p.set("q", state.q);
  if (state.where !== "city") p.set("where", state.where);
  if (state.cat) p.set("cat", state.cat);
  if (state.min) p.set("min", state.min);
  if (state.max) p.set("max", state.max);
  if (state.band) p.set("band", state.band);
  if (state.state) p.set("state", state.state);
  if (state.region) p.set("region", state.region);
  if (state.business) p.set("business", "1");
  if (state.sort !== "relevance") p.set("sort", state.sort);
  if (state.page > 1) p.set("page", state.page);
  const qs = p.toString();
  history[push ? "pushState" : "replaceState"]({}, "", `${location.pathname}${qs ? `?${qs}` : ""}`);
}

/* ---------- rendering ---------- */

let tree = null;
let facets = null;

function findCatName(id) {
  if (!tree) return null;
  const root = tree.roots.find((r) => r.id === id);
  if (root) return root.name;
  for (const list of Object.values(tree.children)) {
    const hit = list.find((c) => c.id === id);
    if (hit) return hit.name;
  }
  return null;
}

function renderCategories() {
  if (!tree) return;
  const active = Number(state.cat) || null;
  const rows = [];
  for (const root of tree.roots) {
    rows.push(
      `<li><a href="#" data-cat="${root.id}" ${
        active === root.id ? 'aria-current="page"' : ""
      }><span>${esc(root.name)}</span><span class="cat-count">${nf.format(root.count)}</span></a></li>`
    );
    if (active === root.id) {
      for (const child of tree.children[root.id] || []) {
        rows.push(
          `<li class="child"><a href="#" data-cat="${child.id}"><span>${esc(
            child.name
          )}</span><span class="cat-count">${nf.format(child.count)}</span></a></li>`
        );
      }
    }
  }
  els.catList.innerHTML = rows.join("");
}

function renderFacets() {
  if (!facets) return;

  els.bandList.innerHTML = (facets.bands || [])
    .map((f) => {
      const label = f.value === "nespecificat" ? "fără preț" : f.value;
      return `<li><button type="button" data-band="${esc(f.value)}" aria-pressed="${
        state.band === f.value
      }"><span>${esc(label)}</span><span class="cat-count">${f.count}</span></button></li>`;
    })
    .join("");

  els.stateList.innerHTML = (facets.states || [])
    .map(
      (f) =>
        `<li><button type="button" data-state="${esc(f.value)}" aria-pressed="${
          state.state === f.value
        }"><span>${esc(f.value)}</span><span class="cat-count">${f.count}</span></button></li>`
    )
    .join("");

  // In Timișoara mode every listing is in Timișoara, so a locality list would
  // just repeat the scope selector at the top of the page. Hide it there and
  // keep it for the whole-county scope, where it actually narrows things down.
  const showRegions = state.where !== "city";
  if (els.regionBlock) els.regionBlock.hidden = !showRegions;
  els.regionList.innerHTML = !showRegions
    ? ""
    : (facets.regions || [])
        .slice(0, 16)
        .map(
          (f) =>
            `<li><button type="button" data-region="${esc(f.value)}" aria-pressed="${
              state.region === f.value
            }"><span>${esc(f.value)}</span><span class="cat-count">${f.count}</span></button></li>`
        )
        .join("");
}

function card(item) {
  const media = item.thumb
    ? `<img src="${esc(item.thumb)}" alt="" loading="lazy" />`
    : `<div class="none">fără foto</div>`;

  const flags = [];
  if (item.state) flags.push(esc(item.state));
  if (item.isBusiness) flags.push("firmă");

  // A good-price listing gets a red spine down its left edge plus a short label,
  // so the marker is visible while scanning and explained on hover.
  const deal = item.deal
    ? `<div class="card-deal" title="${esc(`Preț ${item.deal.label}`)}">
         <span class="deal-text">preț bun <span class="deal-pct">−${item.deal.pct}%</span></span>
       </div>`
    : "";

  // The card opens the analysis panel rather than jumping to OLX. The OLX link
  // lives inside that panel, so the visit is a deliberate choice and the buyer
  // sees the price comparison first.
  return `<article class="card${item.deal ? " is-deal" : ""}" data-id="${esc(item.id)}" tabindex="0" role="button" aria-label="${esc(
    `Analizează: ${item.title}`
  )}">
    <div class="card-media">${media}</div>
    <div class="card-body">
      <h3 class="card-title">${esc(item.title)}</h3>
      <p class="card-price">${
        item.priceValue === 0
          ? '<span class="free">Gratuit</span>'
          : `<strong>${item.priceValue == null ? "—" : nf.format(item.priceValue)}</strong>${
              item.priceValue == null ? "" : `<span class="card-cat">${
                item.currency === "EUR" ? "€" : "lei"
              }</span>`
            }`
      }</p>
      ${deal}
      ${item.category ? `<p class="card-cat">${esc(item.category.name)}</p>` : ""}
      <div class="card-meta">
        <span>${esc(item.city || item.region || "—")}</span>
        <span>${esc(when(item.refreshed))}</span>
        ${flags.length ? `<span>${flags.join(" · ")}</span>` : ""}
        ${item.promoted ? '<span class="promo">promovat</span>' : ""}
      </div>
    </div>
  </article>`;
}

function renderActive() {
  const tags = [];
  const add = (key, label) =>
    tags.push(
      `<button type="button" class="tag" data-clear="${key}">${esc(label)} <span aria-hidden="true">×</span></button>`
    );

  if (state.q) add("q", `„${state.q}”`);
  if (state.cat) {
    const name = findCatName(Number(state.cat));
    if (name) add("cat", name);
  }
  if (state.band) add("band", state.band === "nespecificat" ? "fără preț" : `${state.band} lei`);
  if (state.min) add("min", `de la ${state.min} lei`);
  if (state.max) add("max", `până la ${state.max} lei`);
  if (state.state) add("state", state.state);
  if (state.region) add("region", state.region);
  if (state.business) add("business", "doar firme");

  els.active.innerHTML = tags.join("");
  els.active.hidden = tags.length === 0;
}

function renderPager(q) {
  if (q.pages <= 1) {
    els.pager.innerHTML = "";
    return;
  }
  const bits = [];
  const btn = (n, label = n, cur = false, dis = false) =>
    `<button type="button" data-page="${n}" ${cur ? 'aria-current="page"' : ""} ${
      dis ? "disabled" : ""
    }>${label}</button>`;

  bits.push(btn(q.page - 1, "‹", false, q.page === 1));
  for (let n = 1; n <= q.pages; n++) {
    if (n === 1 || n === q.pages || Math.abs(n - q.page) <= 1) bits.push(btn(n, n, n === q.page));
    else if (Math.abs(n - q.page) === 2) bits.push('<span aria-hidden="true">…</span>');
  }
  bits.push(btn(q.page + 1, "›", false, q.page === q.pages));
  els.pager.innerHTML = bits.join("");
}

/* ---------- data ---------- */

let requestId = 0;

// Set when the user explicitly searches, so the page can move down to the
// listings once they arrive. Filter changes leave the scroll position alone.
let pendingScroll = false;

function setBusy(on) {
  document.body.classList.toggle("busy", on);
}

async function load() {
  const id = ++requestId;

  const p = new URLSearchParams();
  if (state.q) p.set("q", state.q);
  p.set("where", state.where);
  if (state.cat) p.set("cat", state.cat);
  if (state.state) p.set("state", state.state);
  if (state.region) p.set("region", state.region);
  if (state.business) p.set("business", "1");
  if (state.sort) p.set("sort", state.sort);
  p.set("page", state.page);

  const band = BANDS[state.band];
  if (band) {
    if (band[0] != null) p.set("min", band[0]);
    if (band[1] != null) p.set("max", band[1]);
  } else {
    if (state.min) p.set("min", state.min);
    if (state.max) p.set("max", state.max);
  }

  // A live query hits OLX, so show that something is happening.
  setBusy(true);
  let data;
  try {
    const res = await fetch(`/api/search?${p}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    data = await res.json();
  } catch {
    if (id !== requestId) return;
    pendingScroll = false;
    setBusy(false);
    els.grid.innerHTML = "";
    els.empty.hidden = false;
    els.emptyBody.textContent = "Nu am putut încărca rezultatele. Reîncarcă pagina.";
    return;
  }
  setBusy(false);
  if (id !== requestId) return;

  // An explicit search jumps to the listings, but only once results exist:
  // scrolling to an empty grid would just hide the message saying nothing matched.
  if (pendingScroll) {
    pendingScroll = false;
    if (data.items.length) {
      els.results.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  if (data.query.page !== state.page) {
    state.page = data.query.page;
    writeUrl(false);
  }

  const where = state.where;
  els.title.textContent = where === "city" ? "În Timișoara" : "Tot județul Timiș";
  els.bigCount.textContent = nf.format(data.stats.total);
  els.bigUnit.textContent = data.stats.total === 1 ? "anunț" : "anunțuri";
  els.panelNote.textContent =
    data.stats.medianPrice != null
      ? `Preț median ${money(data.stats.medianPrice)}`
      : "Preț median —";
  els.statLow.textContent = nf.format(
    (data.facets.bands || [])
      .filter((b) => ["<100", "100–300"].includes(b.value))
      .reduce((sum, b) => sum + b.count, 0)
  );
  els.statCitiesLabel.textContent = where === "city" ? "Categorii" : "Localități";
  els.statCities.textContent = nf.format(
    where === "city" ? data.stats.categories : data.stats.regions
  );
  els.statBiz.textContent = nf.format(data.stats.business);

  // The grid draws its separators with a grey background behind 1px gaps, so a
  // partly filled last row would show a grey slab. Blank cells finish the row.
  const cols = (getComputedStyle(els.grid).gridTemplateColumns || "").split(" ").filter(Boolean).length || 1;
  const fillers = data.items.length ? (cols - (data.items.length % cols)) % cols : 0;
  // The detail panel needs the listing behind a card id, so the page keeps the
  // current items in memory rather than refetching a single listing later.
  window.__items = data.items;
  els.grid.innerHTML =
    data.items.map(card).join("") +
    Array.from({ length: fillers }, () => '<div class="card-filler" aria-hidden="true"></div>').join("");
  els.empty.hidden = data.items.length > 0;
  // An empty grid is a 2px grey box with nothing in it; hide it entirely.
  els.grid.hidden = data.items.length === 0;
  els.emptyBody.textContent = "Încearcă alt termen, altă categorie sau șterge filtrele.";

  facets = data.facets;
  renderFacets();
  renderActive();
  renderPager(data.query);
  tree = data.rail;
  renderCategories();

  // Chips suggest live searches, so they are not tied to what the capture holds.
  if (!els.chips.children.length) {
    const popular = ["ram", "iphone", "laptop", "placa video", "samsung", "airpods"];
    els.chips.innerHTML = popular
      .map((q) => `<button type="button" class="chip" data-q="${esc(q)}">${esc(q)}</button>`)
      .join("");
  }

  if (data.meta.live) {
    const families = (data.meta.intent?.families || []).slice(0, 2).join(", ");
    els.footNote.textContent = families
      ? `Căutare live pe olx.ro, restrânsă la ${families}. Restul categoriilor și anunțurile din afara familiei căutate sunt ascunse.`
      : "Căutare live pe olx.ro. Fiecare rezultat se deschide pe olx.ro.";
  } else if (data.query.q) {
    // A term was searched but OLX could not be reached, so say that plainly.
    els.footNote.textContent =
      "olx.ro nu a răspuns acum, așa că rezultatele vin din captura salvată. Reîncarcă pentru o căutare live.";
  } else {
    els.footNote.textContent = `Anunțuri publice OLX.ro din Timișoara și județul Timiș. Fiecare rezultat se deschide pe olx.ro.`;
  }

  els.q.value = state.q;
  els.min.value = state.min;
  els.max.value = state.max;
  els.business.checked = state.business;
  els.sort.value = state.sort;
  document.querySelectorAll('input[name="where"]').forEach((r) => {
    r.checked = r.value === state.where;
  });
}

/* ---------- listing detail ---------- */

let sheetId = 0;
let lastFocus = null;

function sheetOpen() {
  return els.sheet && !els.sheet.hidden;
}

function closeSheet() {
  if (!sheetOpen()) return;
  els.sheet.hidden = true;
  document.body.classList.remove("sheet-open");
  // Returning focus to the card that was opened keeps keyboard use sane.
  if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
  lastFocus = null;
}

/**
 * The analysis panel for one listing.
 *
 * Order matters: the verdict and the OLX button come first, because those are
 * what a buyer acts on. The evidence sits underneath, for anyone who wants to
 * check the reasoning before trusting the label.
 */
function sheetHtml(item, analysis) {
  const a = analysis || {};
  const v = a.verdict;

  const go = `<a class="sheet-go" href="${esc(item.url)}" target="_blank" rel="noopener nofollow">
      Vezi anunțul pe OLX
      <span aria-hidden="true">↗</span>
    </a>`;

  const head = `<div class="sheet-head">
      ${item.deal ? `<span class="sheet-flag">preț bun −${item.deal.pct}%</span>` : ""}
      <h2 class="sheet-title" id="sheetTitle">${esc(item.title)}</h2>
      <p class="sheet-price"><strong>${lei(item.priceValue)}</strong></p>
      <p class="sheet-meta">${esc(item.city || item.region || "—")}${
        item.state ? ` · ${esc(item.state)}` : ""
      }${item.category ? ` · ${esc(item.category.name)}` : ""}</p>
    </div>`;

  let verdictBlock = "";
  if (v) {
    verdictBlock = `<div class="sheet-verdict" data-verdict="${esc(v.key)}">
        <span class="verdict-label">${esc(v.label)}</span>
        <span class="verdict-note">${esc(v.note)}</span>
      </div>`;
  } else if (a.gaps && a.gaps.length) {
    verdictBlock = `<div class="sheet-verdict" data-verdict="necunoscut">
        <span class="verdict-label">Nu se poate spune</span>
        <span class="verdict-note">${esc(a.gaps[0])}</span>
      </div>`;
  }

  /*
    The recommended price, as one line with a marker on it.

    A number alone does not say whether the asking price is near it or far from
    it. So the line carries the range the Romanian market actually spans, a tick
    at the recommended price, and a filled dot at this listing's own price. The
    dot's position answers "should I take it" before any sentence does.
  */
  let gauge = "";
  if (a.recommended) {
    const r = a.recommended;
    // The analysis carries its own price; prefer it so the dot can never sit
    // against a different figure than the verdict was computed from.
    const price = Number.isFinite(a.price) ? a.price : item.priceValue;
    const low = Math.min(r.low, price);
    const high = Math.max(r.high, price);
    const span = high - low || 1;
    const at = (v2) => Math.max(0, Math.min(100, ((v2 - low) / span) * 100));

    const pos = Number.isFinite(price) ? at(price) : null;
    const good = r.pct <= 10;
    const cheap = Number.isFinite(price) && price <= r.value;

    gauge = `<div class="gauge" data-side="${cheap ? "under" : "over"}">
      <div class="gauge-top">
        <span class="gauge-k">Preț recomandat</span>
        <span class="gauge-v">${lei(r.value)}</span>
      </div>
      <div class="gauge-track">
        <span class="gauge-range"></span>
        <span class="gauge-tick" style="left:${at(r.value).toFixed(1)}%"></span>
        ${
          pos == null
            ? ""
            : `<span class="gauge-dot" style="left:${pos.toFixed(1)}%"></span>`
        }
      </div>
      <p class="gauge-foot">${
        cheap
          ? `<span class="gauge-good">${good ? "Recomandat să îl prinzi la acest preț" : "Sub prețul recomandat"}</span>`
          : `<span class="gauge-warn">Peste prețul recomandat</span>`
      } · interval ${lei(r.low)}–${lei(r.high)} · ${r.count} anunțuri în România</p>
    </div>`;
  }

  // Evidence rows: only the ones that exist, so a thin analysis does not show a
  // grid of dashes.
  const evidence = [];
  if (a.kit) {
    evidence.push(
      `<div class="ev"><span class="ev-k">Preț folosit în analiză</span><span class="ev-v">${lei(
        a.kit.value
      )}</span><span class="ev-n">${esc(a.kit.why)}; anunțul afișează ${lei(a.kit.base)}</span></div>`
    );
  }
  if (a.peer) {
    evidence.push(
      `<div class="ev"><span class="ev-k">Față de anunțuri similare</span><span class="ev-v">${
        a.peer.below ? "−" : "+"
      }${a.peer.pct}%</span><span class="ev-n">mediana ${lei(
        a.peer.median
      )} din ${a.peer.peers} anunțuri</span></div>`
    );
  }
  if (a.national) {
    evidence.push(
      `<div class="ev"><span class="ev-k">Față de mediana națională</span><span class="ev-v">${
        a.national.below ? "−" : "+"
      }${a.national.pct}%</span><span class="ev-n">mediana ${lei(
        a.national.median
      )} din ${a.national.count} anunțuri</span></div>`
    );
  }
  if (a.versusNew) {
    evidence.push(
      `<div class="ev"><span class="ev-k">Față de produs nou</span><span class="ev-v">${
        a.versusNew.ratio <= 1 ? "−" : "+"
      }${Math.abs(Math.round((1 - a.versusNew.ratio) * 100))}%</span><span class="ev-n">nou ${lei(
        a.versusNew.newMedian
      )} (${esc(a.versusNew.source)})</span></div>`
    );
  }

  const reasons = (a.reasons || []).length
    ? `<ul class="sheet-reasons">${a.reasons.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>`
    : "";

  const sources = (a.sources || []).length
    ? `<p class="sheet-sources">Pe baza: ${a.sources.map(esc).join(" · ")}.</p>`
    : "";

  return `${head}
    <div class="sheet-actions">${go}</div>
    ${verdictBlock}
    ${gauge}
    ${evidence.length ? `<div class="sheet-evidence">${evidence.join("")}</div>` : ""}
    ${reasons}
    ${sources}`;
}

/**
 * Open the panel for one card. The peer verdict and the cross-market numbers
 * come from one request, so the panel needs no second round trip.
 */
async function openSheet(id, cardEl) {
  const item = window.__items && window.__items.find((i) => String(i.id) === String(id));
  if (!item) return;

  lastFocus = cardEl || null;
  const token = ++sheetId;

  els.sheet.hidden = false;
  document.body.classList.add("sheet-open");
  els.sheetBody.innerHTML = sheetHtml(item, null) + '<p class="sheet-loading">Se analizează…</p>';
  els.sheetClose.focus();

  const p = new URLSearchParams();
  p.set("id", id);
  if (state.q) p.set("q", state.q);
  p.set("where", state.where);
  if (state.cat) p.set("cat", state.cat);
  if (state.state) p.set("state", state.state);
  if (state.region) p.set("region", state.region);
  if (state.business) p.set("business", "1");

  let analysis = null;
  try {
    const res = await fetch(`/api/analyse?${p}`);
    if (res.ok) analysis = await res.json();
  } catch {
    analysis = null;
  }
  if (token !== sheetId || !sheetOpen()) return;

  els.sheetBody.innerHTML = sheetHtml(item, analysis);
}

/* ---------- events ---------- */

function commit(push = true) {
  writeUrl(push);
  load();
}

els.form.addEventListener("submit", (e) => {
  e.preventDefault();
  state.q = els.q.value.trim();
  state.page = 1;
  pendingScroll = true;
  commit();
});

document.querySelectorAll('input[name="where"]').forEach((r) => {
  r.addEventListener("change", () => {
    state.where = r.value;
    state.region = "";
    state.page = 1;
    commit();
  });
});

els.chips.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-q]");
  if (!b) return;
  state.q = b.dataset.q;
  els.q.value = state.q;
  state.page = 1;
  pendingScroll = true;
  commit();
});

els.catList.addEventListener("click", (e) => {
  const a = e.target.closest("a[data-cat]");
  if (!a) return;
  e.preventDefault();
  state.cat = state.cat === a.dataset.cat ? "" : a.dataset.cat;
  state.page = 1;
  commit();
});

els.bandList.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-band]");
  if (!b) return;
  state.band = state.band === b.dataset.band ? "" : b.dataset.band;
  state.min = "";
  state.max = "";
  state.page = 1;
  commit();
});

els.stateList.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-state]");
  if (!b) return;
  state.state = state.state === b.dataset.state ? "" : b.dataset.state;
  state.page = 1;
  commit();
});

els.regionList.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-region]");
  if (!b) return;
  state.region = state.region === b.dataset.region ? "" : b.dataset.region;
  state.page = 1;
  commit();
});

for (const input of [els.min, els.max]) {
  input.addEventListener("change", () => {
    state.min = els.min.value;
    state.max = els.max.value;
    state.band = "";
    state.page = 1;
    commit();
  });
}

els.business.addEventListener("change", () => {
  state.business = els.business.checked;
  state.page = 1;
  commit();
});

els.sort.addEventListener("change", () => {
  state.sort = els.sort.value;
  state.page = 1;
  commit();
});

els.active.addEventListener("click", (e) => {
  const t = e.target.closest("[data-clear]");
  if (!t) return;
  const key = t.dataset.clear;
  if (key === "business") state.business = false;
  else state[key] = "";
  state.page = 1;
  commit();
});

els.reset.addEventListener("click", () => {
  Object.assign(state, {
    q: "",
    where: "city",
    cat: "",
    min: "",
    max: "",
    band: "",
    state: "",
    region: "",
    business: false,
    sort: "relevance",
    page: 1,
  });
  commit();
});

els.pager.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-page]");
  if (!b || b.disabled) return;
  state.page = Number(b.dataset.page);
  commit();
  els.grid.scrollIntoView({ behavior: "smooth", block: "start" });
});

/* ---------- listing detail events ---------- */

// A click anywhere on a card opens its analysis; the OLX link lives inside the
// panel, so visiting the ad is a deliberate action rather than an accidental one.
els.grid.addEventListener("click", (e) => {
  const cardEl = e.target.closest("article.card[data-id]");
  if (!cardEl) return;
  openSheet(cardEl.dataset.id, cardEl);
});

// Cards are focusable, so the same panel must open from the keyboard.
els.grid.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  const cardEl = e.target.closest("article.card[data-id]");
  if (!cardEl) return;
  e.preventDefault();
  openSheet(cardEl.dataset.id, cardEl);
});

els.sheetClose.addEventListener("click", closeSheet);
els.sheetBackdrop.addEventListener("click", closeSheet);

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && sheetOpen()) closeSheet();
});

window.addEventListener("popstate", () => {
  readUrl();
  load();
});

/* ---------- boot ---------- */

async function boot() {
  readUrl();
  await load();
}

boot();
