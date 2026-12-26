/* ==========================================================================
   app.js — the whole vanilla site (no dependencies, no build step).
   ==========================================================================
   A faithful port of the React app (VaultBrowser + LessonView +
   SlidesPlayer + PdfPanel) to plain JavaScript.

   Routing (hash based):
     #/                          → vault browser home
     #/?p=<encoded vault path>   → home opened at a group/collection node
     #/lesson/<percent-encoded vault path>?slide=N&step=M
                                 → lesson page; the path is the collection
                                   path + "/" + item id. slide/step are
                                   1-based shareable position params.

   The site works from ANY base path: BASE is derived from
   location.pathname (everything up to and including the last "/").
   ========================================================================== */

(() => {
  "use strict";

  /* ========================================================================
     1. Base path & tiny helpers
     ======================================================================== */

  // e.g. page at https://user.github.io/my-sa-maths-slides/  →  BASE = ".../my-sa-maths-slides/"
  const BASE = location.pathname.slice(0, location.pathname.lastIndexOf("/") + 1);

  const enc = encodeURIComponent;
  const safeDecode = (s) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  };

  /** Encode each path segment of a vault-relative POSIX path. */
  const encodePath = (p) => p.split("/").filter(Boolean).map(enc).join("/");

  /** Lesson hash route for a collection path + item id. */
  const lessonRoute = (collectionPath, itemId) =>
    "#/lesson/" + [...collectionPath.split("/"), itemId].map(enc).join("/");

  /** fetch JSON with a cache-buster so updates show after every git push. */
  async function fetchJSON(url) {
    const bust = url + (url.includes("?") ? "&" : "?") + "v=" + Date.now();
    const r = await fetch(bust);
    if (!r.ok) throw new Error(String(r.status));
    return r.json();
  }

  /** Does a URL exist? (HEAD; used to check slide / PDF availability.) */
  async function urlExists(url) {
    try {
      const r = await fetch(url, { method: "HEAD" });
      return r.ok;
    } catch {
      return false;
    }
  }

  /* localStorage helpers (same keys & JSON encoding as the React app). */
  function lsGet(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  }
  function lsSet(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* private mode etc. */
    }
  }

  /* Minimal DOM builder. */
  function h(tag, attrs, ...children) {
    // Allow omitting the attrs object: h("li", child, …) — anything that is
    // not a plain attribute object (a Node, array, string…) is a child.
    if (
      attrs !== null &&
      attrs !== undefined &&
      (typeof attrs !== "object" || Array.isArray(attrs) || attrs.nodeType)
    ) {
      children.unshift(attrs);
      attrs = null;
    }
    const el = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v == null || v === false) continue;
        if (k === "class") el.className = v;
        else if (k === "html") el.innerHTML = v;
        else if (k === "dataset") Object.assign(el.dataset, v);
        else if (k.startsWith("on") && typeof v === "function")
          el.addEventListener(k.slice(2).toLowerCase(), v);
        else if (v === true) el.setAttribute(k, "");
        else el.setAttribute(k, String(v));
      }
    }
    append(el, children);
    return el;
  }
  function append(el, children) {
    for (const c of children) {
      if (c == null || c === false) continue;
      if (Array.isArray(c)) append(el, c);
      else if (c && typeof c === "object" && !c.nodeType && "html" in c) {
        // { html: "<svg…/>" } — raw markup child (inline icons).
        const tpl = document.createElement("template");
        tpl.innerHTML = String(c.html);
        el.append(tpl.content);
      } else el.append(c.nodeType ? c : document.createTextNode(c));
    }
  }
  const clear = (el) => {
    while (el.firstChild) el.removeChild(el.firstChild);
    return el;
  };

  /* ========================================================================
     2. Inline SVG icon set (stroke-based, inherits currentColor).
     RTL note: "forward/next" points LEFT; "back/previous" points RIGHT.
     ======================================================================== */

  function svg(inner, w = "1.25rem", ht = "1.25rem", extra = "") {
    return (
      `<svg width="${w}" height="${ht}" viewBox="0 0 24 24" fill="none" ` +
      `stroke="currentColor" stroke-width="2" stroke-linecap="round" ` +
      `stroke-linejoin="round" aria-hidden="true"${extra ? " " + extra : ""}>${inner}</svg>`
    );
  }

  const I = {
    nextSlide: (w, ht) => svg('<path d="M15 6l-6 6 6 6"/>', w, ht),
    prevSlide: (w, ht) => svg('<path d="M9 6l6 6-6 6"/>', w, ht),
    nextStep: (w, ht) => svg('<path d="M13.5 8l-4 4 4 4"/>', w, ht, 'stroke-width="2.5"'),
    prevStep: (w, ht) => svg('<path d="M10.5 8l4 4-4 4"/>', w, ht, 'stroke-width="2.5"'),
    play: (w, ht) => svg('<path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none"/>', w, ht),
    pause: (w, ht) =>
      svg(
        '<rect x="7" y="5.5" width="3.4" height="13" rx="1" fill="currentColor" stroke="none"/>' +
          '<rect x="13.6" y="5.5" width="3.4" height="13" rx="1" fill="currentColor" stroke="none"/>',
        w, ht,
      ),
    grid: (w, ht) =>
      svg(
        '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/>' +
          '<rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
        w, ht,
      ),
    fullscreen: (w, ht) => svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', w, ht),
    exitFullscreen: (w, ht) => svg('<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>', w, ht),
    home: (w, ht) => svg('<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/>', w, ht),
    help: (w, ht) =>
      svg(
        '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.3a2.6 2.6 0 1 1 3.6 2.4c-.8.35-1.1.9-1.1 1.8"/>' +
          '<circle cx="12" cy="17" r="0.5" fill="currentColor"/>',
        w, ht,
      ),
    collapseStart: (w, ht) => svg('<path d="M6 6l6 6-6 6"/><path d="M13 6l6 6-6 6"/>', w, ht),
    collapseEnd: (w, ht) => svg('<path d="M18 6l-6 6 6 6"/><path d="M11 6l-6 6 6 6"/>', w, ht),
    expandStart: (w, ht) => svg('<path d="M10 6l6 6-6 6"/><path d="M4 6v12"/>', w, ht),
    expandEnd: (w, ht) => svg('<path d="M14 6l-6 6 6 6"/><path d="M20 6v12"/>', w, ht),
    external: (w, ht) =>
      svg('<path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M19 14v5H5V5h5"/>', w, ht),
    search: (w, ht) => svg('<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>', w, ht),
    chevronDown: (w, ht) => svg('<path d="M6 9l6 6 6-6"/>', w, ht),
    chevronUp: (w, ht) => svg('<path d="M6 15l6-6 6 6"/>', w, ht),
    arrowForward: (w, ht) => svg('<path d="M19 12H5"/><path d="M11 6l-6 6 6 6"/>', w, ht),
    book: (w, ht) =>
      svg(
        '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 5.5v15"/>' +
          '<path d="M20 18v3H6.5"/>',
        w, ht,
      ),
    slides: (w, ht) =>
      svg(
        '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M12 17v3M8.5 20h7"/>' +
          '<path d="M8 12l2.5-3 2 2L15.5 8"/>',
        w, ht,
      ),
    close: (w, ht) => svg('<path d="M6 6l12 12M18 6L6 18"/>', w, ht),
    sigma: (w, ht) => svg('<path d="M17 5H7l6 7-6 7h10"/>', w, ht, 'stroke-width="2.2"'),
  };

  /* ========================================================================
     3. Tree cache + shared vault helpers (ported from VaultBrowser.tsx)
     ======================================================================== */

  let TREE = null; // cached tree.json (module scope, survives route changes)
  let treePromise = null;

  function loadTree() {
    if (TREE) return Promise.resolve(TREE);
    if (!treePromise) {
      treePromise = fetchJSON(BASE + "tree.json")
        .then((t) => {
          TREE = t;
          return t;
        })
        .catch((e) => {
          treePromise = null;
          throw e;
        });
    }
    return treePromise;
  }

  const TYPE_COLOR = {
    "درس": "var(--ds-type-lesson)",
    "تهيئة": "var(--ds-type-warmup)",
    "اختبار": "var(--ds-type-test)",
    "معمل": "var(--ds-type-lab)",
    "استكشاف": "var(--ds-type-explore)",
    "توسع": "var(--ds-type-extend)",
    "مراجعة": "var(--ds-type-review)",
    "دليل": "var(--ds-type-review)",
    "مرجع": "var(--ds-type-reference)",
    "مقدمة": "var(--ds-type-reference)",
    "فصل": "var(--ds-type-reference)",
  };
  const typeColor = (type) => TYPE_COLOR[type] ?? "var(--ds-type-reference)";

  /** "02 - الجبر - المعادلات" → badge "02", name "الجبر - المعادلات". */
  function splitTitle(title) {
    const m = /^(\d+)\s*-\s*(.+)$/.exec(title);
    if (!m) return { badge: null, name: title };
    return { badge: m[1], name: m[2] };
  }

  /** Walk the tree by vault-relative path. */
  function nodeAtPath(root, path) {
    if (!path) return root;
    const segs = path.split("/").filter(Boolean);
    let current = root;
    for (const seg of segs) {
      if (current.kind !== "group") return null;
      const next = current.children.find((c) => c.name === seg);
      if (!next) return null;
      current = next;
    }
    return current;
  }

  function allCollections(node, acc = []) {
    if (node.kind === "collection") acc.push(node);
    else for (const child of node.children) allCollections(child, acc);
    return acc;
  }

  /* ========================================================================
     4. Router
     ======================================================================== */

  const app = document.getElementById("app");
  let cleanup = null; // cleanup function of the mounted view

  function parseHash() {
    const raw = location.hash.replace(/^#/, "");
    const qIndex = raw.indexOf("?");
    const pathPart = qIndex === -1 ? raw : raw.slice(0, qIndex);
    const params = new URLSearchParams(qIndex === -1 ? "" : raw.slice(qIndex + 1));
    if (pathPart.startsWith("/lesson/")) {
      const segs = pathPart.slice("/lesson/".length).split("/").filter(Boolean).map(safeDecode);
      return { view: "lesson", lessonPath: segs.join("/"), params };
    }
    return { view: "home", path: params.get("p") ? safeDecode(params.get("p")) : "", params };
  }

  function render() {
    if (cleanup) {
      cleanup();
      cleanup = null;
    }
    document.title = "شرائح الرياضيات";
    clear(app);
    const route = parseHash();
    if (route.view === "lesson" && route.lessonPath) {
      cleanup = renderLesson(app, route.lessonPath, route.params) || null;
    } else {
      cleanup = renderHome(app, route.path) || null;
    }
  }

  window.addEventListener("hashchange", render);

  /* ========================================================================
     5. VaultBrowser — the home page (ported from VaultBrowser.tsx)
     ======================================================================== */

  function renderHome(root, initialPath) {
    let path = initialPath || "";
    let query = "";

    /* ---- static shell (header + hero with persistent search input) ---- */

    const searchInput = h("input", {
      type: "search",
      class: "vb-search-input",
      placeholder: "ابحث في الدروس…",
      title: "اكتب حرفين على الأقل",
      value: query,
      "aria-label": "البحث في الدروس",
    });

    const body = h("section"); // everything below the hero — re-rendered on state changes

    root.append(
      h("header", { class: "app-header" },
        h("a", { href: "#/", class: "app-header__brand", "aria-label": "الصفحة الرئيسية" },
          h("span", {
            class: "app-header__logo",
            "aria-hidden": "true",
            html: I.sigma("1.3rem", "1.3rem"),
          }),
          h("span", { class: "app-header__name" }, "شرائح الرياضيات"),
        ),
      ),
      h("main", { class: "app-main" },
        h("div", { class: "vb-wrap" },
          h("section", { class: "vb-hero" },
            h("div",
              h("h1", { class: "vb-hero-title" }, "شرائح الرياضيات"),
              h("p", { class: "vb-hero-sub" },
                "دروس الرياضيات بشرائح تفاعلية، إلى جانب الكتاب المدرسي الأصلي — ",
                "للمتوسط والثانوي، وقدرات وتحصيلي قريباً."),
            ),
            h("div", { class: "vb-hero-stats", "aria-label": "إحصائيات المحتوى", html: "" }),
            h("div", { class: "vb-search-box" },
              h("span", { class: "vb-search-icon", html: I.search() }),
              searchInput,
            ),
          ),
          body,
        ),
      ),
    );

    const statsEl = root.querySelector(".vb-hero-stats");

    function setPath(p) {
      path = p;
      // Keep the URL shareable as the user drills down (?p=… inside the hash).
      const url = "#/" + (path ? "?p=" + enc(path) : "");
      history.replaceState(null, "", location.pathname + location.search + url);
      renderBody();
    }

    searchInput.addEventListener("input", () => {
      query = searchInput.value;
      renderBody();
    });

    function renderError() {
      clear(statsEl);
      clear(body);
      body.append(
        h("div", { class: "ds-empty", style: "min-height:50vh" },
          h("p", { class: "ds-empty__title" }, "تعذر تحميل شجرة المحتوى. حاول تحديث الصفحة."),
        ),
      );
    }

    function renderLoading() {
      clear(body);
      body.append(
        h("div", {
          style: "min-height:50vh;display:grid;place-items:center",
          "aria-label": "جارٍ التحميل",
        }, h("div", { class: "ds-spinner" })),
      );
    }

    /* ---- dynamic part ---- */

    function renderBody() {
      const tree = TREE;
      if (!tree) return;
      clear(body);

      const q = query.trim();
      const searchResults =
        q.length < 2
          ? null
          : (() => {
              const out = [];
              for (const collection of allCollections(tree.root)) {
                for (const chapter of collection.chapters) {
                  for (const item of chapter.items) {
                    if (
                      item.title.includes(q) ||
                      item.type.includes(q) ||
                      item.id.includes(q)
                    ) {
                      out.push({ collection, item });
                      if (out.length >= 60) return out;
                    }
                  }
                }
              }
              return out;
            })();

      if (searchResults) {
        body.setAttribute("aria-label", "نتائج البحث");
        body.append(
          h("h2", { class: "vb-section-title" },
            "نتائج البحث ",
            h("span", { class: "ds-chip" }, String(searchResults.length)),
          ),
        );
        if (searchResults.length === 0) {
          body.append(
            h("div", { class: "ds-empty" },
              h("p", { class: "ds-empty__title" }, "لا توجد نتائج مطابقة"),
              h("p", { class: "ds-empty__hint" },
                "جرّب كلمات أعم مثل: «التهيئة»، «اختبار»، «المعادلات»"),
            ),
          );
        } else {
          body.append(
            h("ul", { class: "vb-item-list" },
              searchResults.map(({ collection, item }) =>
                itemRow(item, collection.path, collection.name),
              ),
            ),
          );
        }
        return;
      }

      if (path === "") {
        /* ---- Root: subjects ---- */
        body.setAttribute("aria-label", "الأقسام");
        body.append(h("h2", { class: "vb-section-title" }, "الأقسام"));
        body.append(
          h("div", { class: "vb-card-grid" },
            tree.root.children.map((child) => {
              const empty = child.stats.collections === 0;
              return empty
                ? h("div", { class: "ds-card ds-card--disabled vb-subject-card" },
                    subjectBody(child),
                    h("span", { class: "vb-coming-soon" }, "قريباً"),
                  )
                : h("button", {
                    class: "ds-card ds-card--hover vb-subject-card",
                    onclick: () => setPath(child.path),
                  }, subjectBody(child));
            }),
          ),
        );
        return;
      }

      const node = nodeAtPath(tree.root, path);
      if (node === null) {
        body.append(
          h("div", { class: "ds-empty" },
            h("p", { class: "ds-empty__title" }, "المسار غير موجود"),
            h("button", { class: "ds-btn ds-btn--primary", onclick: () => setPath("") },
              "العودة للرئيسية"),
          ),
        );
        return;
      }

      if (node.kind === "group") {
        /* ---- Group view ---- */
        body.setAttribute("aria-label", node.name);
        body.append(breadcrumbBar());
        body.append(h("h2", { class: "vb-section-title" }, node.name));
        body.append(
          h("div", { class: "vb-card-grid" },
            node.children.map((child) => {
              const empty = child.stats.collections === 0;
              return empty
                ? h("div", { class: "ds-card ds-card--disabled vb-group-card" },
                    groupBody(child),
                    h("span", { class: "vb-coming-soon" }, "قريباً"),
                  )
                : h("button", {
                    class: "ds-card ds-card--hover vb-group-card",
                    onclick: () => setPath(child.path),
                  }, groupBody(child));
            }),
          ),
        );
        return;
      }

      /* ---- Collection view: chapters + lessons ---- */
      body.setAttribute("aria-label", node.name);
      body.append(breadcrumbBar());
      body.append(
        h("div", { class: "vb-collection-head" },
          h("div",
            h("h2", { class: "vb-collection-title" }, node.book ?? node.name),
            h("p", { class: "vb-collection-sub" },
              `${node.name} — ${node.stats.chapters} فصول، ${node.stats.items} درساً واختباراً`),
          ),
          h("span", { class: "ds-chip ds-chip--slides" },
            { html: I.slides("0.95rem", "0.95rem") },
            `${node.stats.slides} شريحة جاهزة`,
          ),
        ),
      );
      node.chapters.forEach((chapter, i) => {
        body.append(
          chapterSection(chapter.title, chapter.slidesCount, i === 0, () =>
            h("ul", { class: "vb-item-list" },
              chapter.items.map((item) => itemRow(item, node.path)),
            ),
          ),
        );
      });
    }

    /* ---- parts ---- */

    function subjectBody(node) {
      return [
        h("span", {
          class: "vb-subject-icon",
          "aria-hidden": "true",
          html: I.book("1.5rem", "1.5rem"),
        }),
        h("h3", { class: "vb-subject-name" }, node.name),
        h("p", { class: "vb-subject-meta" },
          `${node.stats.collections} كتب · ${node.stats.items} درساً واختباراً · ${node.stats.slides} شريحة`),
      ];
    }

    function groupBody(node) {
      return [
        h("h3", { class: "vb-group-name" }, node.name),
        h("p", { class: "vb-subject-meta" },
          node.kind === "collection"
            ? `${node.stats.chapters} فصول · ${node.stats.items} درساً · ${node.stats.slides} شريحة`
            : `${node.stats.collections} كتب · ${node.stats.items} درساً · ${node.stats.slides} شريحة`),
        h("span", { class: "vb-go-arrow", "aria-hidden": "true", html: I.arrowForward("1.1rem", "1.1rem") }),
      ];
    }

    function breadcrumbBar() {
      const segs = path.split("/").filter(Boolean);
      return h(
        "nav",
        { class: "ds-breadcrumb", "aria-label": "مسار التصفح" },
        h("button", { class: "ds-breadcrumb__item", onclick: () => setPath("") }, "الرئيسية"),
        segs.map((seg, i) => {
          const isLast = i === segs.length - 1;
          const segPath = segs.slice(0, i + 1).join("/");
          return h("span", { style: "display:inline-flex;gap:inherit" },
            h("span", { class: "ds-breadcrumb__sep" }, "/"),
            isLast
              ? h("span", { class: "ds-breadcrumb__item ds-breadcrumb__item--current" }, seg)
              : h("button", { class: "ds-breadcrumb__item", onclick: () => setPath(segPath) }, seg),
          );
        }),
      );
    }

    function chapterSection(title, slidesCount, defaultOpen, renderChildren) {
      let open = defaultOpen;
      const chevron = h("span", {
        class: "vb-chapter-chevron" + (open ? " vb-chapter-chevron-open" : ""),
        "aria-hidden": "true",
        html: I.chevronDown("1.1rem", "1.1rem"),
      });
      const head = h("button", {
        class: "vb-chapter-head",
        "aria-expanded": String(open),
        onclick: () => {
          open = !open;
          head.setAttribute("aria-expanded", String(open));
          chevron.classList.toggle("vb-chapter-chevron-open", open);
          renderChapterBody();
        },
      },
        chevron,
        h("h3", { class: "vb-chapter-title" }, title),
        slidesCount > 0 ? h("span", { class: "ds-chip ds-chip--slides" }, `${slidesCount} شريحة`) : null,
      );
      const bodyEl = h("div", { class: "vb-chapter-body" });
      function renderChapterBody() {
        clear(bodyEl);
        if (open) bodyEl.append(renderChildren());
      }
      renderChapterBody();
      return h("div", { class: "ds-card vb-chapter" }, head, bodyEl);
    }

    function itemRow(item, collectionPath, collectionName) {
      const { badge, name } = splitTitle(item.title);
      return h("li",
        h("a", { href: lessonRoute(collectionPath, item.id), class: "vb-item-row" },
          badge !== null
            ? h("span", { class: "vb-item-badge" }, badge)
            : h("span", { class: "vb-item-badge", "aria-hidden": "true" }, "•"),
          h("span", { class: "vb-item-name" }, name),
          collectionName ? h("span", { class: "vb-item-path" }, collectionName) : null,
          h("span", {
            class: "ds-chip ds-chip--type",
            style: `--chip-color:${typeColor(item.type)}`,
          }, item.type),
          item.pages
            ? h("span", { class: "vb-item-pages ds-ltr", dir: "ltr" }, `ص ${item.pages}`)
            : null,
          item.slidesCount > 0
            ? h("span", { class: "ds-chip ds-chip--slides vb-item-slides" },
                { html: I.slides("0.9rem", "0.9rem") },
                String(item.slidesCount))
            : h("span", { class: "vb-item-no-slides" }, "بلا شرائح بعد"),
          h("span", { class: "vb-item-go", "aria-hidden": "true", html: I.arrowForward("1rem", "1rem") }),
        ),
      );
    }

    /* ---- boot ---- */

    renderLoading();
    loadTree()
      .then((tree) => {
        const s = tree.root.stats;
        clear(statsEl);
        statsEl.append(
          h("span", { class: "ds-chip ds-chip--count" }, `${s.collections} كتب`),
          h("span", { class: "ds-chip ds-chip--count" }, `${s.chapters} فصول`),
          h("span", { class: "ds-chip ds-chip--count" }, `${s.items} درساً واختباراً`),
          h("span", { class: "ds-chip ds-chip--slides" }, `${s.slides} شريحة`),
        );
        renderBody();
      })
      .catch(renderError);

    return null; // no cleanup needed
  }

  /* ========================================================================
     6. Lesson detail — built client-side (no server).
        Mirrors src/lib/vault/reader.ts getLessonDetail, but with runtime
        HEAD checks instead of fs stat.
     ======================================================================== */

  async function loadLessonDetail(lessonPath) {
    const segs = lessonPath.split("/").filter(Boolean);
    const itemId = segs[segs.length - 1] ?? "";
    const collectionPath = segs.slice(0, -1).join("/");
    if (!itemId || !collectionPath) throw new Error("مسار غير صالح");

    // Fetch the collection's index.json fresh (cache-busted) — this is what
    // makes "drop a slide file + register it in index.json" work without a
    // rebuild.
    let index;
    try {
      index = await fetchJSON(`${BASE}${encodePath(collectionPath)}/index.json`);
    } catch {
      throw new Error("تعذر تحميل الدرس");
    }

    const flat = [];
    for (const chapter of index.chapters) {
      for (const item of chapter.items) flat.push({ chapter, item, index: flat.length });
    }
    const found = flat.find((f) => f.item.id === itemId);
    if (!found) throw new Error("الدرس غير موجود في الفهرس");

    const { item } = found;

    // Slides: trust the index.json list, verify existence with HEAD requests.
    const slides = [];
    if (item.folder) {
      const folderUrl = `${BASE}${encodePath(collectionPath)}/${enc(item.folder)}`;
      for (const file of item.slides ?? []) {
        const url = `${folderUrl}/${enc(file)}`;
        slides.push({ file, url, exists: await urlExists(url) });
      }
    }

    // Original PDF reference (may be missing — that's fine).
    let pdfUrl = null;
    let pdfExists = false;
    if (item.source) {
      pdfUrl = `${BASE}${encodePath(collectionPath)}/${enc(item.source)}`;
      pdfExists = await urlExists(pdfUrl);
      if (!pdfExists) pdfUrl = null;
    }

    // Trail (breadcrumb) from subject to collection.
    const trail = [];
    let acc = "";
    for (const part of collectionPath.split("/").filter(Boolean)) {
      acc = acc ? `${acc}/${part}` : part;
      trail.push({ name: part, path: acc });
    }

    // Neighbours (previous / next lesson in book order).
    const neighbor = (f) =>
      f
        ? {
            href: lessonRoute(collectionPath, f.item.id),
            title: f.item.title,
            chapter: f.chapter.title,
            type: f.item.type,
          }
        : null;

    return {
      id: item.id,
      title: item.title,
      type: item.type,
      pages: item.pages,
      pdfUrl,
      pdfExists,
      book: index.book,
      slides,
      trail,
      collectionPath,
      prev: neighbor(flat[found.index - 1]),
      next: neighbor(flat[found.index + 1]),
    };
  }

  /* ========================================================================
     7. SlidesPlayer — ported from SlidesPlayer.tsx (postMessage protocol
        per AGENT/protocols/slide-protocol.md, kept EXACTLY).
     ======================================================================== */

  const SLIDE_META_TIMEOUT = 900;
  const AUTOPLAY_INTERVAL = 4000;

  class SlidesPlayer {
    /**
     * @param {Array<{file:string,url:string,exists:boolean}>} slides
     * @param {{onStateChange:Function, initialSlide?:number, initialStep?:number}} opts
     */
    constructor(slides, opts) {
      this.playable = slides.filter((s) => s.exists);
      this.urls = this.playable.map((s) => s.url);
      this.onStateChange = opts.onStateChange;
      this.current = {
        index: Math.min(
          Math.max(opts.initialSlide ?? 0, 0),
          Math.max(this.urls.length - 1, 0),
        ),
        step: Math.max(opts.initialStep ?? 0, 0),
      };
      this.stepsByUrl = {}; // url → announced total steps
      this.pendingStepByUrl = {}; // url → step to seek once meta arrives
      this.metaTimerByUrl = {}; // url → timeout id
      this.pendingMetaUrls = new Set(); // urls whose meta hasn't arrived yet
      this.playing = false;
      this.playTimer = null;

      this._onMessage = (e) => this.handleMessage(e);
      window.addEventListener("message", this._onMessage);
    }

    /* ---- DOM ---- */

    render() {
      if (this.playable.length === 0) return null;
      this.iframe = h("iframe", {
        src: this.urls[this.current.index] ?? "",
        title: `شريحة ${this.current.index + 1}`,
        allow: "fullscreen",
      });
      this.iframe.addEventListener("load", () => this.handleLoad());
      return h("div", { class: "ls-player-stage" },
        h("div", { class: "ls-player-frame" }, this.iframe),
      );
    }

    destroy() {
      window.removeEventListener("message", this._onMessage);
      this.stopAutoplay();
      for (const t of Object.values(this.metaTimerByUrl)) clearTimeout(t);
    }

    /* ---- protocol helpers ---- */

    post(verb, extra) {
      this.iframe?.contentWindow?.postMessage(
        Object.assign({ source: "mathslides-player", verb }, extra),
        "*",
      );
    }

    stepsOf(url) {
      return Math.max(1, this.stepsByUrl[url] ?? 1);
    }

    /* ---- reporting ---- */

    report(patch = {}) {
      const index = patch.index ?? this.current.index;
      const step = patch.step ?? this.current.step;
      const playingNow = patch.playing ?? this.playing;
      const url = this.urls[index] ?? "";

      let globalTotal = 0;
      for (const u of this.urls) globalTotal += this.stepsOf(u);
      let position = 0;
      for (let i = 0; i < index; i++) position += this.stepsOf(this.urls[i] ?? "");
      position += Math.min(step, this.stepsOf(url) - 1);

      this.onStateChange({
        slideIndex: index,
        slidesTotal: this.urls.length,
        step: Math.min(step, this.stepsOf(url) - 1),
        stepsTotal: this.stepsOf(url),
        position,
        globalTotal,
        playing: playingNow,
      });
    }

    /* ---- navigation core ---- */

    applySlide(index, step) {
      const clamped = Math.min(Math.max(index, 0), Math.max(this.urls.length - 1, 0));
      const url = this.urls[clamped] ?? "";
      const sameUrl = url === (this.urls[this.current.index] ?? "");

      if (sameUrl && this.iframe) {
        // Seek inside the already-loaded slide — no reload needed.
        const steps = this.stepsOf(url);
        const target = Math.min(step, steps - 1);
        if (target > 0) this.post("goto", { step: target });
        else this.post("reset");
        this.current = { index: clamped, step: target };
        this.report({ index: clamped, step: target });
        return;
      }

      // Remember the requested step for when the slide announces its meta.
      this.pendingStepByUrl[url] = step > 0 ? step : null;
      if (!(url in this.stepsByUrl)) this.stepsByUrl[url] = 1;
      this.pendingMetaUrls.add(url);
      this.current = { index: clamped, step };
      if (this.iframe) {
        this.iframe.src = url; // changing src reloads the iframe
        this.iframe.title = `شريحة ${clamped + 1}`;
      }
      this.report({ index: clamped, step });
    }

    lastStepOf(index) {
      return this.stepsOf(this.urls[index] ?? "") - 1;
    }

    nextStep() {
      const { index, step } = this.current;
      const url = this.urls[index] ?? "";
      if (this.pendingMetaUrls.has(url)) return; // still announcing — don't skip
      const steps = this.stepsOf(url);
      if (step < steps - 1) {
        this.current = { index, step: step + 1 };
        this.post("next");
        this.report({ index, step: step + 1 });
      } else if (index < this.urls.length - 1) {
        this.applySlide(index + 1, 0);
      } else {
        this.setPlaying(false);
      }
    }

    prevStep() {
      const { index, step } = this.current;
      if (step > 0) {
        this.current = { index, step: step - 1 };
        this.post("prev");
        this.report({ index, step: step - 1 });
      } else if (index > 0) {
        this.applySlide(index - 1, this.lastStepOf(index - 1));
      }
    }

    nextSlide() {
      const { index } = this.current;
      if (index < this.urls.length - 1) this.applySlide(index + 1, 0);
      else this.setPlaying(false);
    }

    prevSlide() {
      const { index } = this.current;
      if (index > 0) this.applySlide(index - 1, 0);
    }

    goToSlide(index, step = 0) {
      this.applySlide(index, step);
    }

    seekGlobal(position) {
      let remaining = Math.max(0, Math.min(position, 10000));
      for (let i = 0; i < this.urls.length; i++) {
        const steps = this.stepsOf(this.urls[i]);
        if (remaining < steps || i === this.urls.length - 1) {
          this.applySlide(i, Math.min(remaining, steps - 1));
          return;
        }
        remaining -= steps;
      }
    }

    first() {
      this.applySlide(0, 0);
    }

    last() {
      this.applySlide(Math.max(this.urls.length - 1, 0), 0);
    }

    togglePlay() {
      if (!this.playing) {
        // If already at the very end, restart from the beginning.
        const { index, step } = this.current;
        const url = this.urls[index] ?? "";
        if (index === this.urls.length - 1 && step >= this.stepsOf(url) - 1) {
          this.applySlide(0, 0);
        }
      }
      this.setPlaying(!this.playing);
    }

    setPlaying(v) {
      if (this.playing === v) return;
      this.playing = v;
      if (v) {
        this.playTimer = setInterval(() => this.nextStep(), AUTOPLAY_INTERVAL);
      } else if (this.playTimer) {
        clearInterval(this.playTimer);
        this.playTimer = null;
      }
      this.report({ playing: v });
    }

    stopAutoplay() {
      if (this.playTimer) clearInterval(this.playTimer);
      this.playTimer = null;
      this.playing = false;
    }

    /* ---- slide messages (slide-protocol.md) ---- */

    handleMessage(e) {
      const data = e.data;
      if (!data || data.source !== "mathslides-slide") return;
      // Only trust the main player iframe (prevents preview iframes noise).
      if (e.source !== this.iframe?.contentWindow) return;

      const url = this.urls[this.current.index] ?? "";
      if (data.type === "meta") {
        const steps = Math.max(1, Number(data.steps) || 1);
        this.stepsByUrl[url] = steps;
        this.pendingMetaUrls.delete(url);
        if (this.metaTimerByUrl[url]) {
          clearTimeout(this.metaTimerByUrl[url]);
          delete this.metaTimerByUrl[url];
        }
        const pending = this.pendingStepByUrl[url];
        this.pendingStepByUrl[url] = null;
        if (pending != null && pending > 0) {
          this.post("goto", { step: Math.min(pending, steps - 1) });
          this.current = { ...this.current, step: Math.min(pending, steps - 1) };
        }
        this.report();
      } else if (data.type === "state") {
        const step = Math.max(0, Number(data.step) || 0);
        this.current = { ...this.current, step };
        this.report({ step });
      }
      /* "activity" messages are informational only (manual-toggle bars). */
    }

    /* ---- iframe load → hello / fallback ---- */

    handleLoad() {
      const url = this.urls[this.current.index] ?? "";
      this.post("hello");
      // No-protocol fallback: single-step slide (meta never arrives).
      if (this.metaTimerByUrl[url]) clearTimeout(this.metaTimerByUrl[url]);
      this.metaTimerByUrl[url] = setTimeout(() => {
        if (!(url in this.stepsByUrl)) this.stepsByUrl[url] = 1;
        this.pendingMetaUrls.delete(url); // stop suppressing next-step
        this.report();
      }, SLIDE_META_TIMEOUT);
    }
  }

  /* ========================================================================
     8. LessonView — the lesson presentation page (ported from LessonView.tsx)
     ======================================================================== */

  const MIN_PCT = 15;
  const MAX_PCT = 85;
  const DEFAULT_PCT = 55; // slides panel share

  const LS = {
    split: "msp:split-pct",
    slidesCollapsed: "msp:slides-collapsed",
    pdfCollapsed: "msp:pdf-collapsed",
    barsVisible: "msp:bars-visible",
  };

  function renderLesson(root, lessonPath, params) {
    const initialPosition = {
      slide: Math.max(0, (Number(params.get("slide")) || 1) - 1),
      step: Math.max(0, (Number(params.get("step")) || 1) - 1),
    };

    /* ---- loading state ---- */

    root.append(
      h("div", { class: "stage-root" },
        h("div", { class: "ls-center-state", "aria-label": "جارٍ التحميل" },
          h("div", { class: "ds-spinner" })),
      ),
    );

    let player = null;
    let disposed = false; // set when the route changes before mount finishes
    let teardown = null;

    loadLessonDetail(lessonPath)
      .then((lesson) => {
        if (disposed) return;
        teardown = mount(lesson) || null;
      })
      .catch((e) => {
        if (disposed) return;
        clear(root);
        root.append(
          h("div", { class: "stage-root" },
            h("div", { class: "ls-center-state" },
              h("p", { class: "ls-center-title" }, e.message || "تعذر تحميل الدرس"),
              h("a", { href: "#/", class: "ds-btn ds-btn--primary" }, "العودة للرئيسية"),
            ),
          ),
        );
      });

    function mount(lesson) {
      document.title = `${lesson.title} | شرائح الرياضيات`;

      const playableSlides = lesson.slides.filter((s) => s.exists);
      const hasSlides = playableSlides.length > 0;

      /* ---- state ---- */

      let pct = Math.min(Math.max(lsGet(LS.split, DEFAULT_PCT), MIN_PCT), MAX_PCT);
      let slidesCollapsed = lsGet(LS.slidesCollapsed, false);
      let pdfCollapsed = lsGet(LS.pdfCollapsed, false);
      let barsVisible = lsGet(LS.barsVisible, true);
      let isDragging = false;
      let isFullscreen = false;
      let overviewOpen = false;
      let helpOpen = false;
      let playerState = null;

      // Sensible default folds for lessons missing an asset.
      if (!hasSlides && lesson.pdfExists) slidesCollapsed = true;
      if (hasSlides && !lesson.pdfExists) pdfCollapsed = true;

      const gradeName = lesson.trail[lesson.trail.length - 1]?.name ?? lesson.collectionPath;

      /* ---- element refs (filled during DOM build) ---- */

      let stage, panelsEl, slidesPanel, slidesRail, pdfPanel, pdfRail, splitter;
      let topBar, bottomBar, fab, slidesToggleBtn, pdfToggleBtn, fsBtn;
      let prevSlideBtn, prevStepBtn, nextStepBtn, nextSlideBtn, playBtn;
      let counterMain, counterSub, progressEl, progressFill, ticksEl;
      let modalHost;

      /* ---- helpers ---- */

      const setBarsVisible = (v) => {
        barsVisible = v;
        lsSet(LS.barsVisible, v);
        syncBars();
      };
      const toggleBars = () => setBarsVisible(!barsVisible);

      const toggleFullscreen = () => {
        if (!document.fullscreenElement) {
          stage.requestFullscreen?.().catch(() => undefined);
        } else {
          document.exitFullscreen?.().catch(() => undefined);
        }
      };
      const onFullscreenChange = () => {
        isFullscreen = !!document.fullscreenElement;
        fsBtn.innerHTML = isFullscreen
          ? I.exitFullscreen("1.1rem", "1.1rem")
          : I.fullscreen("1.1rem", "1.1rem");
      };

      function toggleSlides() {
        if (!slidesCollapsed && pdfCollapsed) return; // keep at least one panel open
        slidesCollapsed = !slidesCollapsed;
        lsSet(LS.slidesCollapsed, slidesCollapsed);
        syncPanels();
      }
      function togglePdf() {
        if (!pdfCollapsed && slidesCollapsed) return; // keep at least one panel open
        pdfCollapsed = !pdfCollapsed;
        lsSet(LS.pdfCollapsed, pdfCollapsed);
        syncPanels();
      }

      function syncPanels() {
        // slides panel / rail
        slidesPanel.style.display = slidesCollapsed ? "none" : "";
        slidesPanel.style.width = pdfCollapsed ? "100%" : `${pct}%`;
        slidesPanel.style.flex = "";
        slidesRail.style.display = slidesCollapsed ? "" : "none";
        // pdf panel / rail
        pdfPanel.style.display = pdfCollapsed ? "none" : "";
        if (slidesCollapsed) {
          pdfPanel.style.width = "100%";
          pdfPanel.style.flex = "";
        } else {
          pdfPanel.style.width = "auto";
          pdfPanel.style.flex = "1";
        }
        pdfRail.style.display = pdfCollapsed ? "" : "none";
        // splitter
        splitter.style.display = !slidesCollapsed && !pdfCollapsed ? "" : "none";
        // toggle buttons state
        slidesToggleBtn.classList.toggle("ls-bar-btn-active", !slidesCollapsed);
        slidesToggleBtn.setAttribute("aria-pressed", String(!slidesCollapsed));
        pdfToggleBtn.classList.toggle("ls-bar-btn-active", !pdfCollapsed);
        pdfToggleBtn.setAttribute("aria-pressed", String(!pdfCollapsed));
      }

      function syncBars() {
        stage.classList.toggle("ls-bars-visible", barsVisible);
        stage.classList.toggle("ls-bars-hidden", !barsVisible);
      }

      function setPct(v) {
        pct = Math.min(Math.max(v, MIN_PCT), MAX_PCT);
        syncPanels();
      }

      /* ---- splitter (RTL drag) ---- */

      let dragging = false;

      function onSplitterPointerDown(e) {
        e.preventDefault();
        dragging = true;
        isDragging = true;
        stage.classList.add("ls-dragging");
        splitter.setPointerCapture(e.pointerId);
      }
      function onSplitterPointerMove(e) {
        if (!dragging) return;
        const rect = panelsEl.getBoundingClientRect();
        // RTL: the slides panel (inline-start) grows from the right edge.
        const raw = ((rect.right - e.clientX) / rect.width) * 100;
        setPct(raw);
      }
      function onSplitterPointerUp(e) {
        if (!dragging) return;
        dragging = false;
        isDragging = false;
        stage.classList.remove("ls-dragging");
        try {
          splitter.releasePointerCapture(e.pointerId);
        } catch {
          /* pointer already released */
        }
        lsSet(LS.split, pct);
      }
      function onSplitterKeyDown(e) {
        if (e.key === "Home" || e.key === "End") {
          e.preventDefault();
          e.stopPropagation();
          const v = e.key === "Home" ? MIN_PCT : MAX_PCT;
          setPct(v);
          lsSet(LS.split, v);
          return;
        }
        const delta = e.key === "ArrowLeft" ? 2 : e.key === "ArrowRight" ? -2 : 0;
        if (!delta) return;
        e.preventDefault();
        e.stopPropagation();
        setPct(pct + delta);
        lsSet(LS.split, pct);
      }
      const resetSplit = () => {
        setPct(DEFAULT_PCT);
        lsSet(LS.split, DEFAULT_PCT);
      };

      /* ---- player wiring ---- */

      function handleStateChange(s) {
        const prev = playerState;
        if (
          prev &&
          prev.slideIndex === s.slideIndex &&
          prev.slidesTotal === s.slidesTotal &&
          prev.step === s.step &&
          prev.stepsTotal === s.stepsTotal &&
          prev.position === s.position &&
          prev.globalTotal === s.globalTotal &&
          prev.playing === s.playing
        ) {
          return;
        }
        playerState = s;
        updateTransport();
        syncUrlPosition();
      }

      // Shareable URL state (?slide=N&step=M inside the hash, 1-based).
      function syncUrlPosition() {
        if (!playerState || playerState.slidesTotal === 0) return;
        const base = "#/lesson/" + encodePath(lessonPath);
        history.replaceState(
          null,
          "",
          `${base}?slide=${playerState.slideIndex + 1}&step=${playerState.step + 1}`,
        );
      }

      function updateTransport() {
        const s = playerState;
        const atLastStep =
          !!s && s.slideIndex >= s.slidesTotal - 1 && s.step >= s.stepsTotal - 1;

        counterMain.textContent = `شريحة ${(s?.slideIndex ?? 0) + 1} / ${
          hasSlides ? playableSlides.length : 0
        }`;
        if (s && s.stepsTotal > 1) {
          counterSub.style.display = "";
          counterSub.textContent = `خطوة ${s.step + 1} / ${s.stepsTotal}`;
        } else {
          counterSub.style.display = "none";
        }

        prevSlideBtn.disabled = !s || s.slideIndex <= 0;
        prevStepBtn.disabled = !s || (s.slideIndex <= 0 && s.step <= 0);
        nextStepBtn.disabled = !s || atLastStep;
        nextSlideBtn.disabled = !s || s.slideIndex >= s.slidesTotal - 1;

        const fillPct =
          s && s.globalTotal > 1 ? (s.position / (s.globalTotal - 1)) * 100 : 0;
        progressFill.style.width = `${fillPct}%`;
        progressEl.setAttribute("aria-valuemax", String(Math.max((s?.globalTotal ?? 1) - 1, 0)));
        progressEl.setAttribute("aria-valuenow", String(s?.position ?? 0));

        // Even slide boundaries as visual guides on the progress bar.
        if (!s || s.slidesTotal <= 1) {
          clear(ticksEl);
        } else {
          clear(ticksEl);
          for (let i = 1; i < s.slidesTotal; i++) {
            ticksEl.append(
              h("span", { class: "ls-progress-tick", style: `inset-inline-start:${(i / s.slidesTotal) * 100}%` }),
            );
          }
        }

        playBtn.title = s?.playing ? "إيقاف التشغيل التلقائي" : "تشغيل تلقائي";
        playBtn.setAttribute("aria-label", playBtn.title);
        playBtn.innerHTML = s?.playing ? I.pause() : I.play();
      }

      function onProgressClick(e) {
        if (!playerState || playerState.globalTotal <= 1) return;
        const rect = progressEl.getBoundingClientRect();
        const frac = (rect.right - e.clientX) / rect.width; // RTL
        const pos = Math.round(frac * (playerState.globalTotal - 1));
        player?.seekGlobal(pos);
      }

      /* ---- modals ---- */

      function openOverview() {
        if (!hasSlides) return;
        overviewOpen = true;
        clear(modalHost);
        modalHost.append(
          h("div", {
            class: "ls-modal-backdrop",
            onclick: (e) => {
              if (e.target === e.currentTarget) closeModals();
            },
          },
            h("div", { class: "ls-modal", role: "dialog", "aria-modal": "true", "aria-label": "شبكة الشرائح" },
              h("div", { class: "ls-modal-head" },
                h("h2", { class: "ls-modal-title" }, "شبكة الشرائح"),
                h("button", {
                  class: "ls-bar-btn",
                  title: "إغلاق (Esc)",
                  html: I.close(),
                  onclick: closeModals,
                }),
              ),
              h("div", { class: "ls-tiles-grid" },
                playableSlides.map((s, i) =>
                  h("button", {
                    class: "ls-tile" + (playerState?.slideIndex === i ? " ls-tile-current" : ""),
                    title: `الانتقال إلى الشريحة ${i + 1}`,
                    onclick: () => {
                      player?.goToSlide(i, 0);
                      closeModals();
                    },
                  },
                    h("span", { class: "ls-tile-frame" },
                      h("iframe", { src: s.url, title: `معاينة الشريحة ${i + 1}`, loading: "lazy", tabindex: "-1" }),
                    ),
                    h("span", { class: "ls-tile-num" }, String(i + 1)),
                  ),
                ),
              ),
            ),
          ),
        );
      }

      function openHelp() {
        helpOpen = true;
        clear(modalHost);
        const row = (keys, desc) =>
          h("tr", h("td", { class: "ls-shortcut-keys", dir: "auto" }, keys), h("td", { class: "ls-shortcut-desc" }, desc));
        modalHost.append(
          h("div", {
            class: "ls-modal-backdrop",
            onclick: (e) => {
              if (e.target === e.currentTarget) closeModals();
            },
          },
            h("div", { class: "ls-modal", role: "dialog", "aria-modal": "true", "aria-label": "الاختصارات والمساعدة" },
              h("div", { class: "ls-modal-head" },
                h("h2", { class: "ls-modal-title" }, "الاختصارات والاستخدام"),
                h("button", {
                  class: "ls-bar-btn",
                  title: "إغلاق (Esc)",
                  html: I.close(),
                  onclick: closeModals,
                }),
              ),
              h("div", { class: "ls-help-body" },
                h("table", { class: "ls-shortcut-table" },
                  h("tbody",
                    row("مسافة / ←", "خطوة للأمام"),
                    row("→", "خطوة للخلف"),
                    row("↓ / Page Down", "الشريحة التالية"),
                    row("↑ / Page Up", "الشريحة السابقة"),
                    row("Home / End", "أول شريحة / آخر شريحة"),
                    row("O", "شبكة الشرائح"),
                    row("F", "ملء الشاشة"),
                    row("P", "إظهار / إخفاء أشرطة التحكم"),
                    row("نقر على شريط التقدم", "الانتقال إلى موضع"),
                    row("سحب الفاصل", "تغيير حجم اللوحتين"),
                    row("نقر مزدوج على الفاصل", "إعادة الحجم الافتراضي"),
                  ),
                ),
                h("p", { class: "ls-help-note" },
                  "أشرطة التحكم لا تختفي تلقائياً؛ أظهرها أو أخفها بنفسك من زر السهم ",
                  "في الشريط العلوي، أو من الزر العائم أسفل الشاشة، أو بمفتاح P."),
              ),
            ),
          ),
        );
      }

      function closeModals() {
        overviewOpen = false;
        helpOpen = false;
        clear(modalHost);
      }

      /* ---- keyboard shortcuts (identical to the React app) ---- */

      const onKey = (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const target = e.target;
        if (
          target &&
          (target.tagName === "INPUT" ||
            target.tagName === "TEXTAREA" ||
            target.tagName === "SELECT" ||
            target.isContentEditable)
        ) {
          return;
        }

        if (e.key === "Escape") {
          if (overviewOpen || helpOpen) closeModals();
          return;
        }
        if (overviewOpen || helpOpen) return;

        if (!player) return;

        switch (e.key) {
          case " ":
          case "Enter":
          case "ArrowLeft": // forward in RTL
            e.preventDefault();
            player.nextStep();
            break;
          case "ArrowRight":
            e.preventDefault();
            player.prevStep();
            break;
          case "ArrowDown":
          case "PageDown":
            e.preventDefault();
            player.nextSlide();
            break;
          case "ArrowUp":
          case "PageUp":
            e.preventDefault();
            player.prevSlide();
            break;
          case "Home":
            player.first();
            break;
          case "End":
            player.last();
            break;
          case "f":
          case "F":
            toggleFullscreen();
            break;
          case "p":
          case "P":
            toggleBars();
            break;
          case "o":
          case "O":
            openOverview();
            break;
        }
      };

      /* ---- DOM build (mirrors LessonView.tsx render tree) ---- */

      slidesRail = h("button", {
        class: "ls-rail ls-rail-start",
        title: "إظهار لوحة الشرائح",
        "aria-label": "إظهار لوحة الشرائح",
        onclick: toggleSlides,
      },
        { html: I.expandEnd("1.15rem", "1.15rem") },
        h("span", { class: "ls-rail-text" }, "شرائح الدرس"),
      );

      pdfRail = h("button", {
        class: "ls-rail ls-rail-end",
        title: "إظهار لوحة الكتاب",
        "aria-label": "إظهار لوحة الكتاب",
        onclick: togglePdf,
      },
        { html: I.expandEnd("1.15rem", "1.15rem") },
        h("span", { class: "ls-rail-text" }, "الكتاب (PDF)"),
      );

      // Slides panel content: player or empty state.
      let slidesPanelContent;
      if (hasSlides) {
        player = new SlidesPlayer(lesson.slides, {
          onStateChange: handleStateChange,
          initialSlide: initialPosition.slide,
          initialStep: initialPosition.step,
        });
        slidesPanelContent = player.render();
      } else {
        slidesPanelContent = h("div", { class: "ls-panel-empty" },
          { html: I.slides("2.4rem", "2.4rem") },
          h("p", { class: "ls-panel-empty-title" }, "لا توجد شرائح لهذا الدرس بعد"),
          h("p", { class: "ls-panel-empty-hint" },
            "تُنشأ الشرائح في مجلد الدرس وتُسجَّل بالترتيب في مصفوفة",
            h("span", { dir: "ltr" }, " slides "),
            "بملف ",
            h("span", { dir: "ltr" }, "index.json"),
            " للصف، فتظهر هنا تلقائياً."),
        );
      }

      slidesPanel = h("section", { class: "ls-panel", "aria-label": "لوحة شرائح الدرس" },
        slidesPanelContent,
        h("button", {
          class: "ls-panel-corner ls-panel-corner-start",
          title: "طي لوحة الشرائح",
          "aria-label": "طي لوحة الشرائح",
          html: I.collapseStart("1.05rem", "1.05rem"),
          onclick: toggleSlides,
        }),
      );

      splitter = h("div", {
        class: "ls-splitter",
        role: "separator",
        "aria-orientation": "vertical",
        "aria-label": "تغيير حجم اللوحتين",
        "aria-valuemin": String(MIN_PCT),
        "aria-valuemax": String(MAX_PCT),
        tabindex: "0",
        title: "اسحب لتغيير الحجم — نقرة مزدوجة لإعادة الضبط",
        onpointerdown: onSplitterPointerDown,
        onpointermove: onSplitterPointerMove,
        onpointerup: onSplitterPointerUp,
        onpointercancel: onSplitterPointerUp,
        onkeydown: onSplitterKeyDown,
        ondblclick: resetSplit,
      });

      // PdfPanel port: iframe when the PDF exists, placeholder otherwise.
      const pdfContent = lesson.pdfUrl
        ? h("iframe", {
            class: "ls-pdf-frame",
            src: lesson.pdfUrl,
            title: `الكتاب المدرسي — ${lesson.title}`,
          })
        : h("div", { class: "ls-panel-empty" },
            { html: I.book("2.4rem", "2.4rem") },
            h("p", { class: "ls-panel-empty-title" }, "لا يوجد ملف PDF لهذا الدرس"),
            h("p", { class: "ls-panel-empty-hint" },
              "يُضاف ملف الكتاب الأصلي إلى مجلد الصف داخل الخزنة ويُشار إليه في ",
              "حقل ",
              h("span", { dir: "ltr" }, "source"),
              " بالفهرس."),
          );

      pdfPanel = h("section", { class: "ls-panel", "aria-label": "لوحة الكتاب المدرسي" },
        h("div", { class: "ls-pdf-stage" }, pdfContent),
        h("div", {
          class: "ls-panel-corner ls-panel-corner-end",
          role: "group",
          "aria-label": "أدوات لوحة الكتاب",
        },
          lesson.pdfUrl
            ? h("a", {
                class: "ls-corner-btn",
                href: lesson.pdfUrl,
                target: "_blank",
                rel: "noopener noreferrer",
                title: "فتح الكتاب في تبويب جديد",
                "aria-label": "فتح الكتاب في تبويب جديد",
                html: I.external("1.05rem", "1.05rem"),
              })
            : null,
          h("button", {
            class: "ls-corner-btn",
            title: "طي لوحة الكتاب",
            "aria-label": "طي لوحة الكتاب",
            html: I.collapseEnd("1.05rem", "1.05rem"),
            onclick: togglePdf,
          }),
        ),
      );

      panelsEl = h("div", { class: "ls-panels", dir: "rtl" },
        slidesRail, slidesPanel, splitter, pdfPanel, pdfRail);

      /* ---- top bar ---- */

      slidesToggleBtn = h("button", {
        class: "ls-bar-btn",
        title: "إظهار/طي لوحة الشرائح",
        html: I.slides("1.1rem", "1.1rem"),
        onclick: toggleSlides,
      });
      pdfToggleBtn = h("button", {
        class: "ls-bar-btn",
        title: "إظهار/طي لوحة الكتاب",
        html: I.book("1.1rem", "1.1rem"),
        onclick: togglePdf,
      });
      fsBtn = h("button", {
        class: "ls-bar-btn",
        title: "ملء الشاشة (F)",
        html: I.fullscreen("1.1rem", "1.1rem"),
        onclick: toggleFullscreen,
      });

      topBar = h("header", { class: "ls-bar ls-bar-top" },
        h("a", { href: "#/", class: "ls-brand", title: "الصفحة الرئيسية" },
          h("span", { class: "ls-brand-logo", "aria-hidden": "true", html: I.sigma("1.1rem", "1.1rem") }),
          h("span", { class: "ls-crumb" },
            h("span", { class: "ls-crumb-grade" }, gradeName),
            h("span", { class: "ls-crumb-sep" }, "·"),
            h("span", { class: "ls-crumb-lesson" }, lesson.title),
          ),
        ),
        h("div", { class: "ls-bar-actions" },
          slidesToggleBtn,
          pdfToggleBtn,
          h("span", { class: "ls-bar-divider" }),
          lesson.prev
            ? h("a", {
                href: lesson.prev.href,
                class: "ls-bar-btn",
                title: `الدرس السابق: ${lesson.prev.title}`,
                html: I.prevSlide("1.1rem", "1.1rem"),
              })
            : h("span", { class: "ls-bar-btn-disabled", title: "لا يوجد درس سابق", html: I.prevSlide("1.1rem", "1.1rem") }),
          lesson.next
            ? h("a", {
                href: lesson.next.href,
                class: "ls-bar-btn",
                title: `الدرس التالي: ${lesson.next.title}`,
                html: I.nextSlide("1.1rem", "1.1rem"),
              })
            : h("span", { class: "ls-bar-btn-disabled", title: "لا يوجد درس تالٍ", html: I.nextSlide("1.1rem", "1.1rem") }),
          h("span", { class: "ls-bar-divider" }),
          h("button", {
            class: "ls-bar-btn",
            title: "إخفاء أشرطة التحكم (P)",
            "aria-label": "إخفاء أشرطة التحكم",
            html: I.chevronDown("1.1rem", "1.1rem"),
            onclick: toggleBars,
          }),
          h("button", {
            class: "ls-bar-btn",
            title: "الاختصارات والمساعدة",
            html: I.help("1.1rem", "1.1rem"),
            onclick: openHelp,
          }),
          fsBtn,
          h("a", { href: "#/", class: "ls-bar-btn", title: "الصفحة الرئيسية", html: I.home("1.1rem", "1.1rem") }),
        ),
      );

      /* ---- bottom bar (transport) ---- */

      prevSlideBtn = h("button", {
        class: "ls-transport-btn",
        title: "الشريحة السابقة (↑)",
        "aria-label": "الشريحة السابقة",
        html: I.prevSlide(),
        onclick: () => player?.prevSlide(),
      });
      prevStepBtn = h("button", {
        class: "ls-transport-btn",
        title: "خطوة للخلف (→)",
        "aria-label": "خطوة للخلف",
        html: I.prevStep(),
        onclick: () => player?.prevStep(),
      });
      nextStepBtn = h("button", {
        class: "ls-transport-btn",
        title: "خطوة للأمام (مسافة / ←)",
        "aria-label": "خطوة للأمام",
        html: I.nextStep(),
        onclick: () => player?.nextStep(),
      });
      nextSlideBtn = h("button", {
        class: "ls-transport-btn",
        title: "الشريحة التالية (↓)",
        "aria-label": "الشريحة التالية",
        html: I.nextSlide(),
        onclick: () => player?.nextSlide(),
      });
      playBtn = h("button", {
        class: "ls-transport-btn",
        title: "تشغيل تلقائي",
        "aria-label": "تشغيل تلقائي",
        html: I.play(),
        onclick: () => player?.togglePlay(),
      });
      counterMain = h("span", { class: "ls-counter-main" }, `شريحة 1 / ${hasSlides ? playableSlides.length : 0}`);
      counterSub = h("span", { class: "ls-counter-sub" });
      progressFill = h("span", { class: "ls-progress-fill", style: "width:0%" });
      ticksEl = h("span");
      progressEl = h("div", {
        class: "ls-progress",
        role: "progressbar",
        "aria-label": "تقدم العرض",
        "aria-valuemin": "0",
        "aria-valuemax": "0",
        "aria-valuenow": "0",
        title: "انقر للانتقال",
        onclick: onProgressClick,
      }, ticksEl, progressFill);

      bottomBar = h("footer", { class: "ls-bar ls-bar-bottom" },
        h("button", {
          class: "ls-bar-btn",
          title: "شبكة الشرائح (O)",
          html: I.grid("1.1rem", "1.1rem"),
          disabled: hasSlides ? null : true,
          onclick: openOverview,
        }),
        h("span", { class: "ls-bar-divider" }),
        prevSlideBtn,
        prevStepBtn,
        h("span", { class: "ls-counter" }, counterMain, counterSub),
        nextStepBtn,
        nextSlideBtn,
        progressEl,
        playBtn,
      );

      fab = h("button", {
        class: "ls-show-bars-fab",
        title: "إظهار أشرطة التحكم (P)",
        "aria-label": "إظهار أشرطة التحكم",
        onclick: toggleBars,
      },
        { html: I.chevronUp("1rem", "1rem") },
        h("span", null, "أشرطة التحكم"),
      );

      modalHost = h("div");

      stage = h("div", { class: "stage-root ls-stage ls-bars-visible" },
        panelsEl,
        topBar,
        bottomBar,
        fab,
        modalHost,
      );

      clear(root);
      root.append(stage);

      /* ---- initial sync + listeners ---- */

      syncPanels();
      syncBars();
      splitter.setAttribute("aria-valuenow", String(Math.round(pct)));
      // Keep aria-valuenow fresh while the splitter moves.
      const pctObserver = new MutationObserver(() => {
        splitter.setAttribute("aria-valuenow", String(Math.round(pct)));
      });
      pctObserver.observe(slidesPanel, { attributes: true, attributeFilter: ["style"] });

      document.addEventListener("fullscreenchange", onFullscreenChange);
      window.addEventListener("keydown", onKey);

      if (player) player.report(); // initial transport state

      return () => {
        // cleanup on route change
        document.removeEventListener("fullscreenchange", onFullscreenChange);
        window.removeEventListener("keydown", onKey);
        pctObserver.disconnect();
        player?.destroy();
      };
    }

    // The lesson view mounts asynchronously; expose a teardown that works
    // even before mounting completes.
    return () => {
      disposed = true;
      teardown?.();
    };
  }

  /* ========================================================================
     9. Boot
     ======================================================================== */

  render();
})();
