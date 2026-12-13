/* möbius 100% In-Browser Trilingual (EN · DE · IT) PDF Weekly Plan Parser.
 * Uses locally vendored Mozilla pdf.js (`./vendor/pdf.min.mjs`) — zero external CDNs or servers. */
(function (root) {
  "use strict";

  var WEEKDAYS_EN = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  var WEEKDAY_ALIASES = {
    monday: 0, mon: 0, montag: 0, "lunedì": 0, lunedi: 0, lun: 0,
    tuesday: 1, tue: 1, tues: 1, dienstag: 1, "martedì": 1, martedi: 1, mar: 1,
    wednesday: 2, wed: 2, mittwoch: 2, "mercoledì": 2, mercoledi: 2, mer: 2,
    thursday: 3, thu: 3, thur: 3, thurs: 3, donnerstag: 3, "giovedì": 3, giovedi: 3, gio: 3,
    friday: 4, fri: 4, freitag: 4, "venerdì": 4, venerdi: 4, ven: 4,
    saturday: 5, sat: 5, samstag: 5, sabato: 5, sab: 5,
    sunday: 6, sun: 6, sonntag: 6, domenica: 6, dom: 6
  };

  var DATE_RE = /\b(\d{1,2})[./](\d{1,2})[./](\d{4}|\d{2})\b/g;
  var WEEK_RE = /\b(?:KW|CW|Week|Wk|Settimana|Sett\.?)\s*0?(\d{1,2})\b/i;
  var SEASON_RE = /(?:Saison|Season|Stagione)\s+(\d{4}\s*\/\s*\d{2,4})/i;
  var HOUR_PAT = "(2[0-4]|[01]?\\d)(?!\\d)(?:[:.]([0-5]\\d))?(?:\\s*(am|pm))?";
  var TIME_LINE_RE = new RegExp(
    "^(ab|ca\\.?|circa|gegen|um|from|at|approx\\.?|ore|dalle|alle)?\\s*" +
    HOUR_PAT +
    "(?:\\s*Uhr)?(?:\\s*(?:-|–|—|bis|to|alle|fino\\s+alle)\\s*" +
    HOUR_PAT +
    ")?(\\s*Uhr)?\\s*(.*)$",
    "i"
  );
  var MEET_RE = /\b(?:Treff(?:punkt)?|Meet(?:ing)?(?:\s+time)?|Ritrovo|Convocazione|Appuntamento)\s*:?\s*(?:um\s*|at\s*|ore\s*|alle\s*)?([01]?\d|2[0-3])[:.]([0-5]\d)(?:\s*(am|pm))?(?:\s*Uhr)?/i;

  var _pdfjsPromise = null;

  function loadPdfJs() {
    if (_pdfjsPromise) return _pdfjsPromise;
    if (root.pdfjsLib) return Promise.resolve(root.pdfjsLib);
    var modUrl = typeof window !== "undefined"
      ? new URL("./vendor/pdf.min.mjs", window.location.href).href
      : "./vendor/pdf.min.mjs";
    _pdfjsPromise = import(modUrl).then(function (lib) {
      if (typeof window !== "undefined" && lib.GlobalWorkerOptions) {
        lib.GlobalWorkerOptions.workerSrc = new URL("./vendor/pdf.worker.mjs", window.location.href).href;
      }
      return lib;
    });
    return _pdfjsPromise;
  }

  function cleanText(text) {
    var norm = String(text || "").normalize ? String(text || "").normalize("NFKC") : String(text || "");
    norm = norm.replace(/([A-Za-zÄÖÜäöüßÀÈÉÌÒÙàèéìòù])\$/g, "$1ff");
    return norm.replace(/\s+/g, " ").trim();
  }

  function hasSuspiciousGlyphs(text) {
    return /[A-Za-zÄÖÜäöüßÀÈÉÌÒÙàèéìòù][^\w\s\-–/().,:;!?&'’+"]|[A-Za-zÄÖÜäöüßÀÈÉÌÒÙàèéìòù][0-9][A-Za-zäöüßàèéìòù]/.test(text);
  }

  function rgbToColorName(rgb) {
    if (!rgb || rgb.length < 3) return "black";
    var r = rgb[0], g = rgb[1], b = rgb[2];
    if (r > 1 || g > 1 || b > 1) {
      r /= 255; g /= 255; b /= 255;
    }
    var high = Math.max(r, g, b);
    var low = Math.min(r, g, b);
    if (high - low < 0.15) return "black";
    var d = high - low;
    var h;
    if (high === r) h = (((g - b) / d) % 6 + 6) % 6;
    else if (high === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 12 || h >= 340) return "red";
    if (h < 55) return "orange";
    if (h < 170) return "green";
    if (h < 255) return "blue";
    return "purple";
  }

  function classifyEvent(title, color) {
    var low = (title || "").toLowerCase();
    if (/\bu\s?-?\d{2}\b|\bprimavera\b|\bunder\s*23\b/.test(low) || color === "purple") return "u23";
    if (/essen\b|brunch|frühstück|fruehstueck|breakfast|lunch|dinner|meal|snack|kaffee|coffee|pranzo|cena|colazione|spuntino|merenda|pasto/.test(low)) return "meal";
    if (/abfahrt|abflug|rückfahrt|rückflug|ankunft|anreise|abreise|hotel|reise|depart|departure|arrival|flight|travel|bus\b|partenza|viaggio|volo|rientro|ritorno|arrivo|trasferta|ritiro|pullman/.test(low)) return "travel";
    if (/individuell|individual|individuale|behandlung|treatment|trattamento|terapia|physio|fisioterapia|fisio|reha|rehab|riabilitazione|massage|massaggio/.test(low)) return "individual";
    if (/\((?:h|a|home|away|c|t|casa|trasferta)\)|testspiel|friendly|amichevole|match|game|partita|gara|kick-?off|calcio\s+d'inizio|anstoß|anstoss|\bvs\.?\b/.test(low)) return "match";
    if (/training|practice|pitch|gym|strength|conditioning|kraft|athletik|einheit|session|regeneration|recovery|auslaufen|laufen|running|spinning|abschlusstraining|allenamento|palestra|forza|atletica|seduta|recupero|scarico|corsa|rifinitura/.test(low)) return "training";
    if (/besprechung|meeting|video|briefing|aktivierung|activation|treff|meet|analyse|analysis|sitzung|ansprache|riunione|attivazione|ritrovo|analisi|convocazione/.test(low) && low.indexOf("mitglieder") === -1) return "team";
    if (/pressekonferenz|press|conferenza\s+stampa|stampa|signier|autogramm|signing|autografi|mitglieder|assembly|assemblea|foto|photo|medien|media|interview|intervista|sponsor|kartenkauf|kartenverkauf|ticketing|biglietteria|termin|event|evento/.test(low) || color === "orange") return "club";
    if (/\bfrei\b|\bday\s*off\b|\boff\b|\brest\s*day\b|\blibero\b|\briposo\b|\bgiorno\s+libero\b/.test(low)) return "off";
    if (color === "blue") return "individual";
    if (color === "red") {
      if (/\bfc\b|\bsv\b|\bvfl\b|\btsv\b|\bsc\b|\bfsv\b|\bspvgg\b|\bksc\b|\bhsv\b|\butd\b|\bcity\b|\bac\b|\bas\b|\bus\b|\bss\b|:/.test(low)) return "match";
      return "travel";
    }
    return "team";
  }

  function multMatrix(m1, m2) {
    return [
      m1[0] * m2[0] + m1[2] * m2[1],
      m1[1] * m2[0] + m1[3] * m2[1],
      m1[0] * m2[2] + m1[2] * m2[3],
      m1[1] * m2[2] + m1[3] * m2[3],
      m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
      m1[1] * m2[4] + m1[3] * m2[5] + m1[5]
    ];
  }

  function applyMatrix(m, x, y) {
    return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  }

  function extractGraphicsAndColors(page, opsMap, pageHeight) {
    return page.getOperatorList().then(function (opList) {
      var hEdges = [];
      var textColors = [];
      var ctm = [1, 0, 0, 1, 0, 0];
      var ctmStack = [];
      var fillRgb = [0, 0, 0];
      var fillStack = [];
      var tm = [1, 0, 0, 1, 0, 0];

      function recordHEdge(x1, y1, x2, y2) {
        var p1 = applyMatrix(ctm, x1, y1);
        var p2 = applyMatrix(ctm, x2, y2);
        if (Math.abs(p1[1] - p2[1]) <= 1.5 && Math.abs(p2[0] - p1[0]) > 5) {
          hEdges.push({
            x0: Math.min(p1[0], p2[0]),
            x1: Math.max(p1[0], p2[0]),
            top: pageHeight - ((p1[1] + p2[1]) / 2)
          });
        }
      }

      for (var i = 0; i < opList.fnArray.length; i++) {
        var fn = opList.fnArray[i];
        var args = opList.argsArray[i];

        if (fn === opsMap.save) {
          ctmStack.push(ctm.slice());
          fillStack.push(fillRgb.slice());
        } else if (fn === opsMap.restore) {
          if (ctmStack.length) ctm = ctmStack.pop();
          if (fillStack.length) fillRgb = fillStack.pop();
        } else if (fn === opsMap.transform && args && args.length >= 6) {
          ctm = multMatrix(ctm, args);
        } else if (fn === opsMap.setFillRGBColor && args) {
          if (typeof args[0] === "string" && args[0].charAt(0) === "#") {
            var hex = args[0].slice(1);
            fillRgb = [
              parseInt(hex.slice(0, 2), 16) / 255,
              parseInt(hex.slice(2, 4), 16) / 255,
              parseInt(hex.slice(4, 6), 16) / 255
            ];
          } else if (args.length >= 3) {
            fillRgb = [+args[0], +args[1], +args[2]];
          }
        } else if (fn === opsMap.setFillGray && args && args.length >= 1) {
          fillRgb = [+args[0], +args[0], +args[0]];
        } else if (fn === opsMap.setFillCMYKColor && args && args.length >= 4) {
          var c = +args[0], m = +args[1], y = +args[2], k = +args[3];
          fillRgb = [(1 - c) * (1 - k), (1 - m) * (1 - k), (1 - y) * (1 - k)];
        } else if (fn === opsMap.setTextMatrix && args && args.length >= 6) {
          tm = args.slice(0, 6);
        } else if (fn === opsMap.moveText && args && args.length >= 2) {
          tm = multMatrix(tm, [1, 0, 0, 1, +args[0], +args[1]]);
        } else if (fn === opsMap.showText || fn === opsMap.showSpacedText) {
          var pt = applyMatrix(ctm, tm[4], tm[5]);
          textColors.push({ x: pt[0], y: pageHeight - pt[1], color: rgbToColorName(fillRgb) });
        } else if (fn === opsMap.rectangle && args && args.length >= 4) {
          var rx = +args[0], ry = +args[1], rw = +args[2], rh = +args[3];
          if (Math.abs(rh) <= 3 && Math.abs(rw) > 20) {
            recordHEdge(rx, ry, rx + rw, ry);
          } else if (Math.abs(rw) > 20 && Math.abs(rh) > 20) {
            recordHEdge(rx, ry, rx + rw, ry);
            recordHEdge(rx, ry + rh, rx + rw, ry + rh);
          }
        } else if (fn === opsMap.constructPath && args) {
          // pdf.js v4-v6 constructPath: args = [opCode, [Float32Array buffer], minMax] or [opsArray, coordsArray]
          if (Array.isArray(args[1]) && args[1][0] && args[1][0].length !== undefined && typeof args[0] === "number") {
            var buf = args[1][0];
            var curX = 0, curY = 0, kIdx = 0;
            while (kIdx < buf.length) {
              var cmd = buf[kIdx++];
              if (cmd === 0) { // moveTo
                curX = buf[kIdx++]; curY = buf[kIdx++];
              } else if (cmd === 1) { // lineTo
                var nx = buf[kIdx++], ny = buf[kIdx++];
                recordHEdge(curX, curY, nx, ny);
                curX = nx; curY = ny;
              } else if (cmd === 2) { // curveTo
                kIdx += 4; curX = buf[kIdx++]; curY = buf[kIdx++];
              } else if (cmd === 3) { // closePath
                /* no coords */
              } else if (cmd === 4) { // rectangle encoded as 4 points or x,y,w,h
                break;
              } else {
                break;
              }
            }
          } else if (Array.isArray(args[0]) && Array.isArray(args[1])) {
            var subOps = args[0];
            var coords = args[1];
            var ci = 0, sx = 0, sy = 0;
            for (var sIdx = 0; sIdx < subOps.length; sIdx++) {
              var sop = subOps[sIdx];
              if (sop === opsMap.moveTo) {
                sx = coords[ci++]; sy = coords[ci++];
              } else if (sop === opsMap.lineTo) {
                var lx = coords[ci++], ly = coords[ci++];
                recordHEdge(sx, sy, lx, ly);
                sx = lx; sy = ly;
              } else if (sop === opsMap.rectangle) {
                var bx = coords[ci++], by = coords[ci++], bw = coords[ci++], bh = coords[ci++];
                recordHEdge(bx, by, bx + bw, by);
                if (Math.abs(bh) > 3) recordHEdge(bx, by + bh, bx + bw, by + bh);
              } else if (sop === opsMap.curveTo) {
                ci += 4; sx = coords[ci++]; sy = coords[ci++];
              } else if (sop === opsMap.curveTo2 || sop === opsMap.curveTo3) {
                ci += 2; sx = coords[ci++]; sy = coords[ci++];
              }
            }
          }
        }
      }
      return { hEdges: hEdges, textColors: textColors };
    }).catch(function () {
      return { hEdges: [], textColors: [] };
    });
  }

  function extractWordsFromTextContent(tc, pageHeight, textColors) {
    var words = [];
    (tc.items || []).forEach(function (item) {
      var raw = item.str;
      if (!raw || !raw.trim()) return;
      var tr = item.transform;
      var fontSize = Math.max(6, Math.hypot(tr[2], tr[3]) || Math.hypot(tr[0], tr[1]) || item.height || 10);
      var x = tr[4];
      var bottom = pageHeight - tr[5];
      var top = bottom - (item.height || fontSize);
      var totalW = item.width || (raw.length * fontSize * 0.52);

      // Find nearest text fill color recorded at this baseline
      var itemColor = "black";
      var bestDist = 18;
      for (var c = 0; c < textColors.length; c++) {
        var tcPt = textColors[c];
        if (Math.abs(tcPt.y - bottom) <= 6 && tcPt.x >= x - 8 && tcPt.x <= x + totalW + 8) {
          var d = Math.abs(tcPt.y - bottom) + Math.abs(tcPt.x - x) * 0.08;
          if (d < bestDist) {
            bestDist = d;
            itemColor = tcPt.color;
          }
        }
      }

      // Split whitespace-separated tokens into proportional word boxes
      var parts = raw.match(/\S+/g) || [];
      var searchFrom = 0;
      var len = Math.max(1, raw.length);
      parts.forEach(function (tok) {
        var pos = raw.indexOf(tok, searchFrom);
        searchFrom = pos + tok.length;
        var wx0 = x + (pos / len) * totalW;
        var wx1 = x + ((pos + tok.length) / len) * totalW;
        words.push({
          text: tok,
          x0: wx0,
          x1: Math.max(wx0 + 1, wx1),
          top: top,
          bottom: bottom,
          size: fontSize,
          color: itemColor
        });
      });
    });
    return words;
  }

  function centerX(w) { return (w.x0 + w.x1) / 2; }

  function findColumns(words) {
    var byDay = {};
    var dayCount = 0;
    words.forEach(function (w) {
      var tok = cleanText(w.text).replace(/[:,.]+$/, "").toLowerCase();
      if (Object.prototype.hasOwnProperty.call(WEEKDAY_ALIASES, tok)) {
        var dIdx = WEEKDAY_ALIASES[tok];
        if (!byDay[dIdx]) { byDay[dIdx] = []; dayCount++; }
        byDay[dIdx].push(w);
      }
    });
    if (dayCount < 5) return null;

    var candidates = [];
    Object.keys(byDay).forEach(function (k) { candidates = candidates.concat(byDay[k]); });

    var bestRow = null;
    var bestLen = 0;
    candidates.forEach(function (cand) {
      var row = {};
      var rLen = 0;
      Object.keys(byDay).forEach(function (dKey) {
        byDay[dKey].forEach(function (w) {
          if (Math.abs(w.top - cand.top) <= 8 && !row[dKey]) {
            row[dKey] = w;
            rLen++;
          }
        });
      });
      if (rLen > bestLen) { bestRow = row; bestLen = rLen; }
    });

    if (!bestRow || bestLen < 5) return null;

    var ordered = Object.keys(bestRow)
      .map(function (k) { return { day: +k, word: bestRow[k] }; })
      .sort(function (a, b) { return centerX(a.word) - centerX(b.word); });

    for (var i = 1; i < ordered.length; i++) {
      if (ordered[i].day < ordered[i - 1].day) return null;
    }

    var centers = ordered.map(function (o) { return centerX(o.word); });
    var minGap = Infinity;
    for (var j = 1; j < centers.length; j++) {
      minGap = Math.min(minGap, centers[j] - centers[j - 1]);
    }

    return ordered.map(function (o, idx) {
      var left = idx > 0 ? (centers[idx - 1] + centers[idx]) / 2 : centers[idx] - minGap / 2;
      var right = idx + 1 < centers.length ? (centers[idx] + centers[idx + 1]) / 2 : centers[idx] + minGap / 2;
      return {
        day: o.day,
        left: left,
        right: right,
        head_top: o.word.top,
        head_bottom: o.word.bottom
      };
    });
  }

  function groupLines(words) {
    var sorted = words.slice().sort(function (a, b) {
      return ((a.top + a.bottom) / 2) - ((b.top + b.bottom) / 2) || a.x0 - b.x0;
    });
    var lines = [];
    sorted.forEach(function (w) {
      var y = (w.top + w.bottom) / 2;
      var last = lines[lines.length - 1];
      if (last && Math.abs(last.y - y) <= 3.8) {
        last.words.push(w);
      } else {
        lines.push({ y: y, words: [w] });
      }
    });
    return lines
      .map(function (line) {
        line.words.sort(function (a, b) { return a.x0 - b.x0; });
        line.text = cleanText(line.words.map(function (w) { return w.text; }).join(" "));
        var counts = {};
        var bestCol = "black", bestN = 0, maxSz = 0;
        line.words.forEach(function (w) {
          counts[w.color] = (counts[w.color] || 0) + 1;
          if (counts[w.color] > bestN) { bestN = counts[w.color]; bestCol = w.color; }
          if (w.size > maxSz) maxSz = w.size;
        });
        line.color = bestCol;
        line.size = maxSz;
        return line;
      })
      .filter(function (l) { return !!l.text; });
  }

  function findHalfdayDivider(hEdges, top, bottom, width) {
    var sums = {};
    hEdges.forEach(function (e) {
      if (e.top > top + 25 && e.top < bottom - 25) {
        var bucket = Math.round(e.top / 2);
        sums[bucket] = (sums[bucket] || 0) + (Math.min(e.x1, 2000) - e.x0);
      }
    });
    var keys = Object.keys(sums);
    if (!keys.length) return null;
    var bestK = null, bestVal = 0;
    keys.forEach(function (k) {
      var ki = +k;
      var comb = sums[ki] + (sums[ki + 1] || 0);
      if (comb > bestVal) { bestVal = comb; bestK = ki; }
    });
    return bestVal >= width * 0.75 ? (bestK + 0.5) * 2 : null;
  }

  function fmtHhmm(hStr, mStr, ampm) {
    var h = +hStr;
    var m = +(mStr || 0);
    if (ampm) {
      var ap = ampm.toLowerCase();
      if (ap === "pm" && h < 12) h += 12;
      else if (ap === "am" && h === 12) h = 0;
    }
    if (h === 24) h = 0;
    return (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m;
  }

  function parseTimeLine(line) {
    var m = TIME_LINE_RE.exec(line);
    if (!m) return null;
    var prefix = (m[1] || "").toLowerCase();
    var h1 = m[2], m1 = m[3], ap1 = m[4];
    var h2 = m[5], m2 = m[6], ap2 = m[7];
    var hasMarker = /uhr/i.test(line) || !!ap1 || !!ap2 || ["ore", "alle", "dalle"].indexOf(prefix) !== -1;
    if (!hasMarker && !m1) return null;
    if (/^\d{1,2}[./]\d{1,2}[./]/.test(line)) return null;
    var rest = (m[9] || "").replace(/^[\s\-–:]+|[\s\-–:]+$/g, "");
    return {
      start: fmtHhmm(h1, m1, ap1),
      end: h2 ? fmtHhmm(h2, m2, ap2) : null,
      rest: rest
    };
  }

  function parseColumn(lines, dividerY, warnings, dayName) {
    var events = [];
    var current = null;
    var prevLine = null;

    function flush() {
      if (!current) return;
      if (!current.lines.length) {
        warnings.push(dayName + ": Time " + current.start + " has no event label.");
        current.lines.push(["Session", "black"]);
      }
      var title = current.lines[0][0];
      var color = current.lines[0][1];
      var rest = current.lines.slice(1);

      if (current.start === null) {
        title = current.lines.map(function (x) { return x[0]; }).join(" ");
        rest = [];
      } else {
        while (rest.length && /^\([^)]{1,12}\)$/.test(rest[0][0])) {
          title += " " + rest[0][0];
          rest = rest.slice(1);
        }
      }
      var notesList = rest.map(function (x) { return x[0]; });
      var meetTime = null;
      notesList.forEach(function (n) {
        var mm = MEET_RE.exec(n);
        if (mm) meetTime = fmtHhmm(mm[1], mm[2], mm[3]);
      });

      events.push({
        start: current.start,
        end: current.end,
        meet: meetTime,
        title: title.trim(),
        notes: notesList.join(" · "),
        color: color,
        half_day: current.half_day,
        category: classifyEvent(title, color)
      });
      current = null;
    }

    lines.forEach(function (line) {
      var gap = prevLine ? (line.y - prevLine.y) : 0;
      var paraBreak = gap > 1.75 * line.size;
      var halfDay = dividerY === null ? null : (line.y < dividerY ? "morning" : "afternoon");
      var pt = parseTimeLine(line.text);

      if (pt) {
        flush();
        current = { start: pt.start, end: pt.end, lines: [], half_day: halfDay };
        if (pt.rest) current.lines.push([pt.rest, line.color]);
      } else {
        var startNew = !current || halfDay !== current.half_day;
        if (!startNew && paraBreak && current.lines.length) startNew = true;
        if (!startNew && current.start === null && current.lines.length && current.lines[current.lines.length - 1][1] !== line.color) {
          startNew = true;
        }
        if (startNew) {
          flush();
          current = { start: null, end: null, lines: [], half_day: halfDay };
        }
        current.lines.push([line.text, line.color]);
      }
      prevLine = line;
    });
    flush();

    events.forEach(function (ev) {
      [ev.title, ev.notes].forEach(function (fv) {
        if (fv && hasSuspiciousGlyphs(fv)) {
          warnings.push(dayName + ': Please check "' + fv + '" for possible font-encoding glitches.');
        }
      });
    });
    return events;
  }

  function parseDateToken(txt) {
    var m = /\b(\d{1,2})[./](\d{1,2})[./](\d{4}|\d{2})\b/.exec(txt);
    if (!m) return null;
    var d = +m[1], mo = +m[2], y = +m[3];
    if (y < 100) y += 2000;
    var dt = new Date(y, mo - 1, d, 12, 0, 0);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
    var pad = function (n) { return (n < 10 ? "0" : "") + n; };
    return y + "-" + pad(mo) + "-" + pad(d);
  }

  function fmtDdMmYyyy(iso) {
    var p = iso.split("-");
    return p[2] + "." + p[1] + "." + p[0];
  }

  function parsePage(page, opsMap, engine) {
    var vp = page.getViewport({ scale: 1 });
    var pageHeight = vp.height;

    return Promise.all([
      page.getTextContent(),
      extractGraphicsAndColors(page, opsMap, pageHeight)
    ]).then(function (res) {
      var tc = res[0];
      var gfx = res[1];
      var words = extractWordsFromTextContent(tc, pageHeight, gfx.textColors);
      var cols = findColumns(words);
      if (!cols) return { matched: false, hasText: words.length > 0 };

      var warnings = [];
      var headTop = Math.min.apply(null, cols.map(function (c) { return c.head_top; }));
      var headBot = Math.max.apply(null, cols.map(function (c) { return c.head_bottom; }));

      var headerWords = words
        .filter(function (w) { return w.bottom <= headTop + 4; })
        .sort(function (a, b) { return Math.round(a.top / 4) - Math.round(b.top / 4) || a.x0 - b.x0; });
      var headerText = cleanText(headerWords.map(function (w) { return w.text; }).join(" "));

      var kwM = WEEK_RE.exec(headerText);
      var seasonM = SEASON_RE.exec(headerText);
      var headerDates = [];
      var dm;
      DATE_RE.lastIndex = 0;
      while ((dm = DATE_RE.exec(headerText)) !== null) {
        var hd = parseDateToken(dm[0]);
        if (hd) headerDates.push(hd);
      }

      cols.forEach(function (col) {
        var inHead = words.filter(function (w) {
          var cx = centerX(w);
          return cx >= col.left && cx < col.right && w.top >= headTop - 2 && w.top <= headBot + 30;
        });
        col.date = null;
        col.date_bottom = headBot;
        for (var i = 0; i < inHead.length; i++) {
          var dt = parseDateToken(inHead[i].text);
          if (dt) {
            col.date = dt;
            col.date_bottom = inHead[i].bottom;
            break;
          }
        }
      });

      var votes = {};
      cols.forEach(function (col) {
        if (col.date) {
          var candMon = engine.addDays(col.date, -col.day);
          votes[candMon] = (votes[candMon] || 0) + 1;
        }
      });
      if (headerDates.length) {
        var hMon = engine.mondayOf(headerDates[0]);
        votes[hMon] = (votes[hMon] || 0) + 1;
      }

      var mondays = Object.keys(votes)
        .filter(function (iso) { return engine.weekdayIndex(iso) === 0; })
        .sort(function (a, b) { return votes[b] - votes[a]; });

      if (!mondays.length) {
        throw new Error("No valid week date was found in the PDF header or weekday columns.");
      }
      var monday = mondays[0];

      cols.forEach(function (col) {
        var expected = engine.addDays(monday, col.day);
        if (col.date && col.date !== expected) {
          warnings.push(
            WEEKDAYS_EN[col.day] + " shows " + fmtDdMmYyyy(col.date) +
            " in the PDF; aligned to " + fmtDdMmYyyy(expected) + "."
          );
        }
        col.date = expected;
      });

      var isoInfo = engine.isoWeekAndYear(monday);
      if (kwM && +kwM[1] !== isoInfo.week) {
        warnings.push("Header says CW " + (+kwM[1]) + ", while the dates belong to CW " + isoInfo.week + ".");
      }

      var presentDays = {};
      cols.forEach(function (c) { presentDays[c.day] = true; });
      var missing = [];
      for (var d = 0; d < 7; d++) {
        if (!presentDays[d]) missing.push(WEEKDAYS_EN[d]);
      }
      if (missing.length) warnings.push("Missing weekday columns: " + missing.join(", ") + ".");

      var bodyTop = Math.max.apply(null, cols.map(function (c) { return c.date_bottom; }));
      var bodyWords = words.filter(function (w) { return w.top >= bodyTop - 2; });
      var lowerEdges = gfx.hEdges.filter(function (e) { return e.top > bodyTop; }).map(function (e) { return e.top; });
      var bodyBottom = lowerEdges.length ? Math.max.apply(null, lowerEdges) : pageHeight;
      var tableWidth = cols[cols.length - 1].right - cols[0].left;
      var dividerY = findHalfdayDivider(gfx.hEdges, bodyTop, bodyBottom, tableWidth);

      var allEvents = [];
      cols.forEach(function (col) {
        var colWords = bodyWords.filter(function (w) {
          var cx = centerX(w);
          return cx >= col.left && cx < col.right;
        });
        var lines = groupLines(colWords);
        var dayEvs = parseColumn(lines, dividerY, warnings, WEEKDAYS_EN[col.day]);
        dayEvs.forEach(function (ev) {
          ev.date = col.date;
          allEvents.push(ev);
        });
      });

      var unassigned = bodyWords
        .filter(function (w) {
          var cx = centerX(w);
          return !cols.some(function (col) { return cx >= col.left && cx < col.right; });
        })
        .map(function (w) { return w.text; });
      if (unassigned.length) {
        warnings.push('Unassigned text outside columns: "' + cleanText(unassigned.join(" ")).slice(0, 120) + '"');
      }

      if (!allEvents.length) {
        throw new Error("Found the Monday–Sunday table, but no events inside it.");
      }

      return {
        matched: true,
        result: {
          monday: monday,
          iso_week: isoInfo.week,
          iso_year: isoInfo.year,
          season: seasonM ? seasonM[1].replace(/\s+/g, "") : null,
          events: allEvents,
          warnings: warnings
        }
      };
    });
  }

  function parsePlanPdf(arrayBuffer, customPdfJsLib, customEngine) {
    var engine = customEngine || root.MoebiusEngine;
    var bytes = arrayBuffer instanceof Uint8Array ? arrayBuffer : new Uint8Array(arrayBuffer);

    // Quick header check (%PDF)
    var headStr = "";
    for (var i = 0; i < Math.min(bytes.length, 64); i++) {
      headStr += String.fromCharCode(bytes[i]);
    }
    if (headStr.trim().indexOf("%PDF") !== 0) {
      return Promise.reject(new Error("This is not a PDF file. Please upload the original PDF (not a photo or screenshot)."));
    }

    var libPromise = customPdfJsLib ? Promise.resolve(customPdfJsLib) : loadPdfJs();
    return libPromise.then(function (pdfjsLib) {
      var loadTask = pdfjsLib.getDocument({
        data: bytes,
        isEvalSupported: false,
        useSystemFonts: true
      });
      return loadTask.promise.then(function (doc) {
        var maxPages = Math.min(doc.numPages, 4);
        var anyText = false;

        function tryNext(pageNum) {
          if (pageNum > maxPages) {
            if (!anyText) {
              throw new Error("This PDF contains only scanned images without selectable text. Please upload the original vector PDF.");
            }
            throw new Error("Could not find a weekly table with Monday–Sunday columns in this PDF.");
          }
          return doc.getPage(pageNum).then(function (page) {
            return parsePage(page, pdfjsLib.OPS, engine);
          }).then(function (res) {
            if (res.matched) return res.result;
            if (res.hasText) anyText = true;
            return tryNext(pageNum + 1);
          });
        }

        return tryNext(1).finally(function () {
          try {
            if (doc && typeof doc.cleanup === "function") doc.cleanup();
            if (loadTask && typeof loadTask.destroy === "function") loadTask.destroy();
          } catch (e) { /* ignore cleanup errors */ }
        });
      }, function () {
        throw new Error("Could not open the PDF file. Is it damaged or password-protected?");
      });
    });
  }

  var api = {
    cleanText: cleanText,
    classifyEvent: classifyEvent,
    parsePlanPdf: parsePlanPdf
  };

  root.MoebiusPdfParser = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
