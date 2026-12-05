/* Lead site (shared kit) - mobile menu (owner rule 12), jump to the form, lead forms. No dependencies. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const LANG = (document.documentElement.lang || "lv").slice(0, 2);
  const I18N = {
    lv: { required: "Aizpildiet šo lauku.", phone: "Vajag Latvijas numuru: astoņi cipari, pirmais ir 2, 6 vai 7.", sending: "Pieteikums tiek sūtīts…",
          error: "Nosūtīt neizdevās. Pārliecinieties, ka internets darbojas, un mēģiniet vēl.",
          done: '<strong>Paldies, pieteikums saņemts.</strong> Pēc formas aizpildīšanas sazināmies <b>5 minūšu laikā</b>.',
          uploading: "Sūtām foto…", uploadFailed: "Foto neaizgāja. Mēģiniet vēlreiz vai nosūtiet bez tiem.",
          fileTooBig: "Fails pārsniedz 10 MB.", fileWrongType: "Der tikai JPG, PNG vai WebP.", tooManyFiles: "Ne vairāk kā 3 foto.",
          photoRemove: "Izņemt foto", photoCount: (n) => `Foto: ${n} no 3`, photosRestored: "Pārlūks pārlādējās, foto saglabājušies. Ja pēdējā trūkst, uzņemiet to vēlreiz.",
          },
    en: { required: "Please fill in this field.", phone: "A Latvian number is needed: eight digits, the first one 2, 6 or 7.", sending: "Your request is being sent…",
          error: "The request was not sent. Make sure you are online and try again.",
          done: '<strong>Thank you, your request has been received.</strong> After you submit the form, we contact you <b>within 5 minutes</b>.',
          uploading: "Sending photos…", uploadFailed: "The photos did not go through. Try again or send without them.",
          fileTooBig: "The file is over 10 MB.", fileWrongType: "Only JPG, PNG or WebP.", tooManyFiles: "No more than 3 photos.",
          photoRemove: "Remove photo", photoCount: (n) => `Photos: ${n} of 3`, photosRestored: "The browser reloaded and the photos are kept. If the last one is missing, take it again.",
          },
    ru: { required: "Заполните это поле.", phone: "Нужен латвийский номер: восемь цифр, первая 2, 6 или 7.", sending: "Заявка отправляется…",
          error: "Заявка не отправлена. Проверьте, работает ли интернет, и попробуйте еще раз.",
          done: '<strong>Спасибо, заявка получена.</strong> После отправки формы свяжемся с Вами <b>в течение 5 минут</b>.',
          uploading: "Отправляем фото…", uploadFailed: "Фото не отправились. Попробуйте еще раз или отправьте без них.",
          fileTooBig: "Файл больше 10 МБ.", fileWrongType: "Только JPG, PNG или WebP.", tooManyFiles: "Не более 3 фото.",
          photoRemove: "Убрать фото", photoCount: (n) => `Фото: ${n} из 3`, photosRestored: "Браузер перезагрузился, фото сохранены. Если последнего нет, снимите его снова.",
          },
  };
  const MSG = I18N[LANG] || I18N.lv;
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* ---- mobile nav ---- */
  const toggle = $(".nav-toggle"), nav = $("#nav"), backdrop = $(".nav-backdrop");
  if (toggle && nav) {
    const setOpen = (open) => {
      nav.classList.toggle("is-open", open);
      document.documentElement.classList.toggle("nav-open", open);   // dims + blurs the page, stops it scrolling behind the menu
      toggle.setAttribute("aria-expanded", String(open));
    };
    toggle.addEventListener("click", () => setOpen(!nav.classList.contains("is-open")));
    nav.addEventListener("click", (e) => { if (e.target.closest("a")) setOpen(false); });
    if (backdrop) backdrop.addEventListener("click", () => setOpen(false));
    addEventListener("keydown", (e) => { if (e.key === "Escape" && nav.classList.contains("is-open")) { setOpen(false); toggle.focus(); } });
    matchMedia("(min-width: 1105px)").addEventListener("change", (m) => { if (m.matches) setOpen(false); });
  }

  /* ---- the sticky phone bar steps aside while a lead form is on screen or being filled in ---- */
  const sticky = $(".stickycta"), leadForms = $$("[data-lead-form]");
  if (sticky && leadForms.length) {
    const seen = new Set();
    let focused = false;
    const update = () => sticky.classList.toggle("is-away", focused || seen.size > 0);
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => (en.isIntersecting ? seen.add(en.target) : seen.delete(en.target)));
        update();
      }, { threshold: 0.15 });
      leadForms.forEach((f) => io.observe(f));
    }
    leadForms.forEach((f) => {
      f.addEventListener("focusin", () => { focused = true; update(); });
      f.addEventListener("focusout", () => { setTimeout(() => { focused = leadForms.some((x) => x.contains(document.activeElement)); update(); }, 0); });
    });
  }

  /* ---- jump to the form and focus its first field ---- */
  $$("[data-to-form]").forEach((a) => a.addEventListener("click", (e) => {
    const form = $("#forma");   // the hero form (same form on every page)
    if (!form) return;
    e.preventDefault();
    form.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    const first = form.querySelector("select, input:not([type=hidden])");
    setTimeout(() => first && first.focus({ preventScroll: true }), 450);
  }));

  /* ---- optional photos (recipe: Microsite Building/Photo-in-a-form-recipe) ----
     Downscaled once at add time, one at a time; only the small blobs stay in memory. Each form keeps them in
     sessionStorage, because Android can kill the tab while the camera app is open. Upload happens before the webhook and
     a failed upload stops the send. The field exists only when site_config.json form.image_worker_url is set. */
  const MAX_IMAGES = 3, MAX_BYTES = 10 * 1024 * 1024, MAX_EDGE = 2000, THUMB_EDGE = 320, JPEG_Q = 0.82;
  const TYPES = ["image/jpeg", "image/png", "image/webp"];
  const storeKey = (id) => `lead_photos_v1:${id}`;
  const blobToDataUrl = (blob) => new Promise((res) => {
    const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => res(null); fr.readAsDataURL(blob);
  });
  const dataUrlToBlob = (url) => {
    try {
      const [head, b64] = url.split(",");
      const bin = atob(b64), arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return new Blob([arr], { type: (head.match(/:(.*?);/) || [])[1] || "image/jpeg" });
    } catch (e) { return null; }
  };
  const savePhotos = async (id, files) => {
    try {
      if (!files.length) { sessionStorage.removeItem(storeKey(id)); return; }
      const packed = [];
      for (const f of files) packed.push({ name: f.displayName, size: f.displaySize, upload: await blobToDataUrl(f), thumb: await blobToDataUrl(f.thumbBlob || f) });
      sessionStorage.setItem(storeKey(id), JSON.stringify(packed));
    } catch (e) { try { sessionStorage.removeItem(storeKey(id)); } catch (e2) { /* private mode: photos still work in this tab */ } }
  };
  const loadPhotos = (id) => {
    try {
      return JSON.parse(sessionStorage.getItem(storeKey(id)) || "[]").map((p) => {
        const blob = dataUrlToBlob(p.upload);
        if (!blob) return null;
        blob.displayName = p.name; blob.displaySize = p.size; blob.thumbBlob = dataUrlToBlob(p.thumb) || blob;
        return blob;
      }).filter(Boolean);
    } catch (e) { return []; }
  };
  const clearPhotos = (id) => { try { sessionStorage.removeItem(storeKey(id)); } catch (e) { /* nothing stored */ } };
  // <img> + drawImage scaled by the LONG edge: the smallest decode on phones, never upscales. Falls back to the file itself.
  const downscale = (file, edge, q) => new Promise((resolve) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.decoding = "async";
    let settled = false;
    const finish = (blob) => {
      if (settled) return;                       // clearing src fires a phantom onerror
      settled = true;
      URL.revokeObjectURL(url);
      img.onload = img.onerror = null;
      img.removeAttribute("src");
      resolve(blob || file);
    };
    img.onload = () => {
      try {
        const w = img.naturalWidth, h = img.naturalHeight, scale = Math.min(1, edge / Math.max(w, h));
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(w * scale)); c.height = Math.max(1, Math.round(h * scale));
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        c.toBlob((b) => { c.width = c.height = 0; finish(b); }, "image/jpeg", q);
      } catch (e) { finish(null); }
    };
    img.onerror = () => finish(null);
    img.src = url;
  });
  const sizeText = (n) => (n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1).replace(".0", "")} MB`);
  const initPhotoField = (field) => {
    const input = $("[data-photo-input]", field), drop = $("[data-photo-drop]", field), list = $("[data-photo-list]", field), count = $("[data-photo-count]", field);
    const camera = $("[data-photo-camera]", field), gallery = $("[data-photo-gallery]", field);
    const form = input.form, id = form.id, files = [], urls = [];
    field.photoFiles = files;
    let reserved = 0, chain = Promise.resolve();   // slots are claimed at pick time: downscaling is async and files.length lags
    const note = (text, isErr) => {
      let n = $(".file-status", field);
      if (!n) { n = document.createElement("small"); n.className = "file-status"; field.append(n); }
      n.textContent = text; n.classList.toggle("is-err", !!isErr);
    };
    const render = () => {
      urls.splice(0).forEach(URL.revokeObjectURL);
      list.textContent = "";
      files.forEach((file) => {
        const url = URL.createObjectURL(file.thumbBlob || file); urls.push(url);
        const item = document.createElement("div"), img = document.createElement("img"), size = document.createElement("span"), rm = document.createElement("button");
        item.className = "photo-item"; img.className = "photo-thumb"; img.src = url; img.alt = "";
        size.className = "photo-size"; size.textContent = sizeText(file.displaySize || file.size);
        rm.type = "button"; rm.className = "photo-remove"; rm.setAttribute("aria-label", MSG.photoRemove);
        rm.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
        rm.addEventListener("click", () => {      // by identity: render() rebuilds the list, an index would go stale
          const at = files.indexOf(file);
          if (at !== -1) { files.splice(at, 1); reserved = Math.max(0, reserved - 1); }
          savePhotos(id, files); render(); note("", false);
        });
        item.append(img, size, rm); list.append(item);
      });
      field.classList.toggle("has-file", files.length > 0);
      field.classList.toggle("is-full", Math.max(files.length, reserved) >= MAX_IMAGES);
      count.textContent = files.length ? MSG.photoCount(files.length) : "";
    };
    const accept = (incoming) => {
      const picked = Array.from(incoming || []);
      if (!picked.length) return;
      let problem = "";
      const queue = [];
      for (const file of picked) {
        if (reserved >= MAX_IMAGES) { problem = MSG.tooManyFiles; break; }
        if (!TYPES.includes(file.type)) { problem = MSG.fileWrongType; continue; }
        if (file.size > MAX_BYTES) { problem = MSG.fileTooBig; continue; }
        if (files.some((f) => f.displayName === file.name && f.displaySize === file.size) || queue.some((f) => f.name === file.name && f.size === file.size)) continue;
        reserved++; queue.push(file);
      }
      input.value = "";                           // the same file can be picked again, the camera reopened
      note(problem, !!problem);
      if (!queue.length) return;
      field.classList.toggle("is-full", reserved >= MAX_IMAGES);
      chain = chain.then(async () => {
        for (const file of queue) {               // one decode at a time; the original is dropped after this loop
          const upload = await downscale(file, MAX_EDGE, JPEG_Q);
          upload.displayName = file.name; upload.displaySize = file.size;
          upload.thumbBlob = await downscale(upload, THUMB_EDGE, 0.7);
          if (files.length < MAX_IMAGES) { files.push(upload); await savePhotos(id, files); } else reserved = Math.max(files.length, reserved - 1);
          render();
          await new Promise((r) => setTimeout(r, 0));
        }
      }).catch(() => {});
    };
    input.addEventListener("change", () => accept(input.files));
    // bare capture, never capture="environment": naming a camera makes some Android camera apps restart the tab
    const openPicker = (cam) => {
      if (reserved >= MAX_IMAGES) { note(MSG.tooManyFiles, true); return; }
      if (cam) { input.setAttribute("capture", ""); input.removeAttribute("multiple"); } else { input.removeAttribute("capture"); input.setAttribute("multiple", ""); }
      input.click();
    };
    camera.addEventListener("click", () => openPicker(true));
    gallery.addEventListener("click", () => openPicker(false));
    ["dragenter", "dragover"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("dragging"); }));
    ["dragleave", "dragend"].forEach((ev) => drop.addEventListener(ev, () => drop.classList.remove("dragging")));
    drop.addEventListener("drop", (e) => { e.preventDefault(); drop.classList.remove("dragging"); accept(e.dataTransfer && e.dataTransfer.files); });
    const restored = loadPhotos(id).slice(0, MAX_IMAGES);
    if (restored.length) { files.push(...restored); reserved = files.length; note(MSG.photosRestored, false); }
    render();
  };
  // one photo to the Worker, returns its public URL; a retry after a failed send reuses it
  const uploadImage = async (worker, blob) => {
    if (blob.uploadedUrl) return blob.uploadedUrl;
    const fd = new FormData();
    fd.append("file", blob, blob.displayName || "photo.jpg");   // no Content-Type by hand: the browser adds the boundary
    // the site's own /api/foto first (passes it on to the Worker), then the Worker directly (FORM-FIX-GUIDE)
    const tryUpload = async (url) => {
      const res = await fetch(url, { method: "POST", body: fd });
      const out = await res.json();
      if (!res.ok || !out.success || !out.image_url) throw new Error(out.error || "upload failed");
      return out;
    };
    const out = await tryUpload("/api/foto").catch(() => tryUpload(worker));
    blob.uploadedUrl = out.image_url;
    return out.image_url;
  };
  $$("[data-photo-field]").forEach(initPhotoField);

  /* ---- lead forms (the only contact channel) ---- */
  // Latvian number as the old form checked it: 8 digits starting 2, 6 or 7, optionally preceded by 371 (11 digits)
  const lvPhone = (v) => {
    const d = String(v || "").replace(/\D/g, "");
    const local = d.length === 11 && d.startsWith("371") ? d.slice(3) : d;
    return /^[267]\d{7}$/.test(local) ? "+371 " + local.slice(0, 4) + " " + local.slice(4) : "";
  };
  const valid = (form) => {
    let ok = true, firstBad = null;
    $$("[required]", form).forEach((el) => {
      let bad = !String(el.value || "").trim();
      if (!bad && el.name === "phone") bad = !lvPhone(el.value);
      el.setAttribute("aria-invalid", bad ? "true" : "false");
      const hint = el.parentElement.querySelector(".field__err");
      if (bad) {
        ok = false; firstBad = firstBad || el;
        if (!hint) { const s = document.createElement("small"); s.className = "field__err"; s.textContent = el.name === "phone" ? MSG.phone : MSG.required; el.after(s); }
      } else if (hint) hint.remove();
    });
    if (firstBad) firstBad.focus();
    return ok;
  };

  $$("[data-lead-form]").forEach((form) => {
    const status = $(".form__status", form);
    const btn = form.querySelector("button[type=submit]");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (form.company_website && form.company_website.value) return;          // honeypot
      if (!valid(form)) return;
      const data = Object.fromEntries(new FormData(form).entries());
      // optional choice groups (site_config.json form.choice): a group with nothing chosen still sends its key, empty
      $$("input[type=radio][name]", form).forEach((r) => { if (!(r.name in data)) data[r.name] = ""; });
      delete data.company_website;
      delete data.photo;                                                        // the input's value, not the image
      const field = $("[data-photo-field]", form), photos = (field && field.photoFiles) || [];
      // site_config.json forms.keymap (data-keymap): the DOM names are the kit's, the flow reads the OLD keys (research/FORMS.md)
      let keymap = {}, extra = {};
      try { keymap = JSON.parse(form.dataset.keymap || "{}"); extra = JSON.parse(form.dataset.extra || "{}"); } catch (e) { /* none */ }
      const sel = form.querySelector("select[name=timing] option:checked");
      const level = (sel && sel.dataset.level) || "medium";                     // critical / high / medium; the old form's fallback was medium
      for (const [from, to] of Object.entries(keymap)) if (from in data) { data[to] = data[from]; delete data[from]; }
      if (data.phone) data.phone = lvPhone(data.phone) || data.phone;
      // site_config.json forms.aliases (data-aliases): the live flow still reads the old names, so those are sent as copies
      let aliases = {};
      try { aliases = JSON.parse(form.dataset.aliases || "{}"); } catch (e) { /* none */ }
      for (const [from, to] of Object.entries(aliases)) data[to] = data[from] || "";
      // the flow prints {description}{message}: send the note once, as message
      if (aliases.description === "message") delete data.description;
      const payload = {
        ...data,
        ...extra,
        source: location.href,
        site: form.dataset.site,
        timestamp: new Date().toISOString(),
        urgency_level: level,
        page_path: location.pathname,
        language: document.documentElement.lang || "lv",
        request_id: (crypto.randomUUID && crypto.randomUUID()) || String(Date.now()),
      };
      if (photos.length) payload.image_urls = [];
      btn.disabled = true; btn.setAttribute("aria-busy", "true"); status.className = "form__status"; status.textContent = photos.length ? MSG.uploading : MSG.sending;
      if (photos.length) {
        try {
          field.classList.add("uploading");
          payload.image_urls = await Promise.all(photos.map((b) => uploadImage(form.dataset.imageWorker, b)));
          status.textContent = MSG.sending;
        } catch (err) {                                                         // never send a photo-less lead silently
          status.className = "form__status is-err"; status.textContent = MSG.uploadFailed;
          btn.removeAttribute("aria-busy"); btn.disabled = false;
          return;
        } finally { field.classList.remove("uploading"); }
      }
      // Route (FORM-FIX-GUIDE): the site's own /api/forma/pieteikums first (Cloudflare saves it and forwards to
      // Activepieces with up to 5 tries), twice; then Activepieces directly as a last resort. Some Wi-Fi networks,
      // DNS filters and in-app browsers block cloud.activepieces.com, but the visitor already reached this site.
      // No endpoint yet (lead flow not connected): fail visibly, never pretend the request was sent.
      const post = (url, body, ms) => {
        const c = new AbortController(), timer = setTimeout(() => c.abort(), ms);
        return fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: c.signal })
          .catch(() => ({ ok: false }))                                         // network error counts as a failed attempt
          .finally(() => clearTimeout(timer));
      };
      const proxy = form.dataset.endpoint, direct = form.dataset.direct, id = payload.request_id;
      const pause = () => new Promise((r) => setTimeout(r, 1500));
      try {
        let res = { ok: false };
        if (proxy) {
          res = await post(proxy, { ...payload, client_id: id, attempt: "proxy-1" }, 35000);
          if (!res.ok) { await pause(); res = await post(proxy, { ...payload, client_id: id, attempt: "proxy-2" }, 35000); }
        }
        if (!res.ok && direct) {
          if (proxy) await pause();
          res = await post(direct, { ...payload, via: "direct-fallback", record_id: id }, 20000);
          if (res.ok && proxy) post(proxy, { action: "direct_ok", id }, 8000);   // so the overview doesn't list it as lost
        }
        if (!res.ok) throw new Error(String(res.status));
        form.classList.add("is-sent");
        clearPhotos(form.id);
        status.innerHTML = `<div class="form__done">${MSG.done}</div>`;
        if (window.dataLayer) window.dataLayer.push({ event: "lead_submit", form: form.id });
      } catch (err) {
        status.className = "form__status is-err"; status.textContent = MSG.error;
      } finally {
        btn.removeAttribute("aria-busy");
        if (!form.classList.contains("is-sent")) btn.disabled = false;
      }
    });
  });
})();
