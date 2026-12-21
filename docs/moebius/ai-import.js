/* möbius plan import via AI (stages 2 and 3). Runs in the browser, UI-agnostic.
 * Stage 1 (free): MoebiusPdfParser for PDFs in the möbius template format, tried first by the caller.
 * Stage 2: extract text locally with pdf.js and send only the text.
 * Stage 3: no text (scan) or a photo → render pages as JPEG (long side ≤ 1500 px) and send images.
 * The file itself never leaves the device; a SHA-256 hash lets the app reuse an earlier result. */
(function (root) {
  "use strict";

  var MAX_PAGES = 10;
  var MAX_BYTES = 5 * 1024 * 1024; // PDFs
  var MAX_PHOTO_BYTES = 25 * 1024 * 1024; // photos are downscaled before sending, so the original may be large
  var LONG_SIDE = 1500;
  var MIN_TEXT_CHARS = 80; // less than this on all pages → treat as scan

  var _pdfjs = null;
  function loadPdfJs() {
    if (_pdfjs) return _pdfjs;
    if (root.pdfjsLib) return Promise.resolve(root.pdfjsLib);
    var modUrl = new URL("./vendor/pdf.min.mjs", root.location.href).href;
    _pdfjs = import(modUrl).then(function (lib) {
      lib.GlobalWorkerOptions.workerSrc = new URL("./vendor/pdf.worker.mjs", root.location.href).href;
      return lib;
    });
    return _pdfjs;
  }

  function sha256Hex(buf) {
    return crypto.subtle.digest("SHA-256", buf).then(function (h) {
      return Array.prototype.map.call(new Uint8Array(h), function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
    });
  }

  function canvasToJpegBase64(canvas) {
    var url = canvas.toDataURL("image/jpeg", 0.8);
    return url.slice(url.indexOf(",") + 1);
  }

  // Scale an image/canvas source so its long side is ≤ LONG_SIDE, return base64 JPEG.
  function downscale(source, w, h) {
    var scale = Math.min(1, LONG_SIDE / Math.max(w, h));
    var c = document.createElement("canvas");
    c.width = Math.round(w * scale); c.height = Math.round(h * scale);
    var ctx = c.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(source, 0, 0, c.width, c.height);
    return canvasToJpegBase64(c);
  }

  // Returns { text, images, pages } for a PDF ArrayBuffer.
  function readPdf(buf) {
    return loadPdfJs().then(function (pdfjs) {
      var task = pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false, useSystemFonts: true });
      return task.promise.then(function (doc) {
        var n = Math.min(doc.numPages, MAX_PAGES);
        if (doc.numPages > MAX_PAGES) return Promise.reject(new Error("too_many_pages"));
        var texts = [];
        var chain = Promise.resolve();
        for (var p = 1; p <= n; p++) {
          (function (pageNum) {
            chain = chain.then(function () {
              return doc.getPage(pageNum).then(function (page) {
                return page.getTextContent().then(function (tc) {
                  var line = tc.items.map(function (it) { return it.str; }).join(" ").replace(/\s+/g, " ").trim();
                  texts.push("Seite " + pageNum + ":\n" + line);
                });
              });
            });
          })(p);
        }
        return chain.then(function () {
          var joined = texts.join("\n\n");
          var plain = joined.replace(/Seite \d+:/g, "").trim();
          if (plain.length >= MIN_TEXT_CHARS) return { text: joined, images: [], pages: n };
          // Scan: render pages to images.
          var images = [];
          var c2 = Promise.resolve();
          for (var q = 1; q <= n; q++) {
            (function (pageNum) {
              c2 = c2.then(function () {
                return doc.getPage(pageNum).then(function (page) {
                  var vp1 = page.getViewport({ scale: 1 });
                  var scale = LONG_SIDE / Math.max(vp1.width, vp1.height);
                  var vp = page.getViewport({ scale: scale });
                  var canvas = document.createElement("canvas");
                  canvas.width = Math.round(vp.width); canvas.height = Math.round(vp.height);
                  var ctx = canvas.getContext("2d");
                  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
                  return page.render({ canvasContext: ctx, viewport: vp }).promise.then(function () {
                    images.push({ media_type: "image/jpeg", data: canvasToJpegBase64(canvas) });
                  });
                });
              });
            })(q);
          }
          return c2.then(function () { return { text: "", images: images, pages: n }; });
        }).finally(function () { try { doc.cleanup(); task.destroy(); } catch (e) { /* ignore */ } });
      });
    });
  }

  // Photo (JPEG/PNG/HEIC via browser decode) → one downscaled JPEG.
  function readImage(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        try { resolve({ text: "", images: [{ media_type: "image/jpeg", data: downscale(img, img.naturalWidth, img.naturalHeight) }], pages: 1 }); }
        catch (e) { reject(e); } finally { URL.revokeObjectURL(url); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("bad_image")); };
      img.src = url;
    });
  }

  // Prepare a File for the server: { hash, text, images, pages, kind }.
  function prepare(file) {
    var isPdf = /pdf/i.test(file.type) || /\.pdf$/i.test(file.name);
    if (file.size > (isPdf ? MAX_BYTES : MAX_PHOTO_BYTES)) return Promise.reject(new Error("too_big"));
    return file.arrayBuffer().then(function (buf) {
      return sha256Hex(buf).then(function (hash) {
        var p = isPdf ? readPdf(buf) : readImage(file);
        return p.then(function (r) { r.hash = hash; r.kind = isPdf ? "pdf" : "image"; return r; });
      });
    });
  }

  // Send prepared content to the plan-import function. `today` as JJJJ-MM-TT.
  function importPlan(prepared, today, lang, fileName) {
    if (!root.MoebiusAuth) return Promise.reject(new Error("auth_missing"));
    return root.MoebiusAuth.callFunction("plan-import", {
      lang: lang, today: today, text: prepared.text || "", images: prepared.images || [], file_name: fileName || ""
    });
  }

  root.MoebiusAiImport = { prepare: prepare, importPlan: importPlan, MAX_PAGES: MAX_PAGES, MAX_BYTES: MAX_BYTES, MAX_PHOTO_BYTES: MAX_PHOTO_BYTES };
})(typeof globalThis !== "undefined" ? globalThis : window);
