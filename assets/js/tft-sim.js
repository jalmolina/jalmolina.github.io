/* Simulador de la pizarra LabVIEW -> STM32 + ST7789.
 * Reproduce en el navegador el mismo protocolo que el proyecto real:
 *  - PC (LabVIEW): RGB888 -> RGB565, imagen dividida en 3840 segmentos de 15 px,
 *    solo se envían los segmentos que cambiaron.
 *  - Trama: AA 55 | N (U16) | CHK (U16) | N filas de 34 B (pos + 16 palabras), big-endian.
 *  - UART simulada a 115200 8N1 (11 520 B/s).
 *  - STM32: misma máquina de estados que LV_ParseByte() en main.c.
 */
(function () {
  "use strict";
  var root = document.getElementById("tft-sim");
  if (!root) return;

  var W = 240, H = 240, NPX = W * H;
  var STEP = 15, WORDS = 16, SEG_ROW = 16, SEGS = 3840, ROW_B = 34;

  var pc = root.querySelector("#sim-pc");
  var tft = root.querySelector("#sim-tft");
  var pctx = pc.getContext("2d", { willReadFrequently: true });
  var tctx = tft.getContext("2d");
  var colorIn = root.querySelector("#sim-color");
  var widthIn = root.querySelector("#sim-width");
  var speedIn = root.querySelector("#sim-speed");
  var out = {
    queue: root.querySelector("#st-queue"),
    eta: root.querySelector("#st-eta"),
    segs: root.querySelector("#st-segs"),
    size: root.querySelector("#st-size"),
    ok: root.querySelector("#st-ok"),
    bad: root.querySelector("#st-bad"),
    hex: root.querySelector("#st-hex")
  };

  /* ---------------- Lado PC (LabVIEW) ---------------- */
  function clearPC() {
    pctx.fillStyle = "#ffffff";
    pctx.fillRect(0, 0, W, H);
  }
  clearPC();

  var prev = new Uint16Array(NPX).fill(0xFFFF);   /* imagen enviada antes (blanco) */

  function rgb565(r, g, b) { return ((r >> 3) << 11) | ((g >> 2) << 5) | (b >> 3); }
  function swap16(v) { return ((v & 0xFF) << 8) | (v >> 8); }  /* LabVIEW manda cada píxel con bytes intercambiados */

  function buildFrame(rows) {
    var n = rows.length, buf = new Uint8Array(6 + n * ROW_B), sum = 0, p = 6, i, k, w;
    for (i = 0; i < n; i++) for (k = 0; k < 17; k++) sum = (sum + rows[i][k]) & 0xFFFF;
    buf[0] = 0xAA; buf[1] = 0x55;
    buf[2] = n >> 8; buf[3] = n & 0xFF;
    buf[4] = sum >> 8; buf[5] = sum & 0xFF;
    for (i = 0; i < n; i++) for (k = 0; k < 17; k++) {
      w = rows[i][k]; buf[p++] = w >> 8; buf[p++] = w & 0xFF;
    }
    return buf;
  }

  function sendFrame(rows) {
    if (!rows.length) return;
    var f = buildFrame(rows);
    enqueue(f);
    out.segs.textContent = rows.length;
    out.size.textContent = f.length.toLocaleString("es") + " B";
    showHex(f);
  }

  /* Equivale al bucle del evento <image>: convierte, compara y arma las filas */
  function snapshot(full) {
    var d = pctx.getImageData(0, 0, W, H).data;
    var cur = new Uint16Array(NPX), i, pos, base, k, changed, r, idx, rows = [];
    for (i = 0; i < NPX; i++) cur[i] = rgb565(d[4 * i], d[4 * i + 1], d[4 * i + 2]);
    for (pos = 0; pos < SEGS; pos++) {
      base = pos * STEP;
      changed = !!full;
      for (k = 0; !changed && k < STEP; k++) if (cur[base + k] !== prev[base + k]) changed = true;
      if (!changed) continue;
      r = new Uint16Array(17);
      r[0] = pos;
      for (k = 0; k < WORDS; k++) {
        idx = base + k;
        r[1 + k] = idx < NPX ? swap16(cur[idx]) : 0;
      }
      rows.push(r);
    }
    prev = cur;
    sendFrame(rows);
  }

  function sendClear() {
    clearPC();
    prev.fill(0xFFFF);
    var r = new Uint16Array(17); r[0] = 0xFFFF;   /* fila especial: borrar */
    sendFrame([r]);
  }

  /* Mouse / toque: como los eventos Mouse Down y Mouse Move del VI */
  var drawing = false, moves = 0, last = null;
  function pt(e) {
    var rc = pc.getBoundingClientRect();
    return { x: (e.clientX - rc.left) * W / rc.width, y: (e.clientY - rc.top) * H / rc.height };
  }
  function pen() {
    pctx.strokeStyle = pctx.fillStyle = colorIn.value;
    pctx.lineWidth = +widthIn.value;
    pctx.lineCap = pctx.lineJoin = "round";
  }
  pc.addEventListener("pointerdown", function (e) {
    e.preventDefault();
    pc.setPointerCapture(e.pointerId);
    drawing = true; moves = 0; last = pt(e); pen();
    pctx.beginPath(); pctx.arc(last.x, last.y, pctx.lineWidth / 2, 0, 2 * Math.PI); pctx.fill();
    snapshot(false);
  });
  pc.addEventListener("pointermove", function (e) {
    if (!drawing) return;
    var p = pt(e); pen();
    pctx.beginPath(); pctx.moveTo(last.x, last.y); pctx.lineTo(p.x, p.y); pctx.stroke();
    last = p;
    if (++moves % 3 === 0) snapshot(false);   /* el VI manda la imagen cada 3 movimientos */
  });
  function up() { if (drawing) { drawing = false; snapshot(false); } }
  pc.addEventListener("pointerup", up);
  pc.addEventListener("pointercancel", up);

  root.querySelector("#sim-clear").addEventListener("click", sendClear);
  root.querySelector("#sim-full").addEventListener("click", function () { snapshot(true); });

  /* ---------------- UART simulada ---------------- */
  var chunks = [], off = 0, qLen = 0;
  function enqueue(b) { chunks.push(b); qLen += b.length; }
  function deliver(n) {
    while (n > 0 && chunks.length) {
      var c = chunks[0], k = Math.min(n, c.length - off), i;
      for (i = 0; i < k; i++) parse(c[off + i]);
      off += k; n -= k; qLen -= k;
      if (off >= c.length) { chunks.shift(); off = 0; }
    }
  }

  /* ---------------- STM32: LV_ParseByte() ---------------- */
  var img = tctx.createImageData(W, H), dirty = true;
  function fillWhite() { img.data.fill(255); dirty = true; }
  fillWhite();

  var SYNC1 = 0, SYNC2 = 1, HEADER = 2, ROWS = 3;
  var st = SYNC1, hdr = [], row = new Uint8Array(ROW_B), ri = 0;
  var nRows = 0, chk = 0, sum = 0, cnt = 0, framesOk = 0, framesBad = 0;

  function rowSum(r) {
    var s = (r[0] << 8) | r[1], i;
    for (i = 0; i < WORDS; i++) s += (r[2 + 2 * i] << 8) | r[3 + 2 * i];
    return s;
  }
  function processRow(r) {
    var pos = (r[0] << 8) | r[1], x0, y, i, v, o;
    if (pos === 0xFFFF) { sum = (sum + rowSum(r)) & 0xFFFF; fillWhite(); return true; }
    if (pos >= SEGS) return false;
    sum = (sum + rowSum(r)) & 0xFFFF;
    x0 = (pos % SEG_ROW) * STEP; y = (pos / SEG_ROW) | 0;
    for (i = 0; i < STEP; i++) {
      v = (r[3 + 2 * i] << 8) | r[2 + 2 * i];          /* deshace el intercambio de bytes */
      o = 4 * (y * W + x0 + i);
      img.data[o] = (v >> 11) << 3;
      img.data[o + 1] = ((v >> 5) & 0x3F) << 2;
      img.data[o + 2] = (v & 0x1F) << 3;
    }
    dirty = true;
    return true;
  }
  function endFrame() { if (sum === chk) framesOk++; else framesBad++; st = SYNC1; }
  function parse(b) {
    switch (st) {
      case SYNC1: if (b === 0xAA) st = SYNC2; break;
      case SYNC2:
        if (b === 0x55) { hdr = []; st = HEADER; }
        else if (b !== 0xAA) st = SYNC1;
        break;
      case HEADER:
        hdr.push(b);
        if (hdr.length === 4) {
          nRows = (hdr[0] << 8) | hdr[1]; chk = (hdr[2] << 8) | hdr[3];
          sum = 0; cnt = 0; ri = 0;
          if (nRows > SEGS) st = SYNC1;
          else if (nRows === 0) endFrame();
          else st = ROWS;
        }
        break;
      case ROWS:
        row[ri++] = b;
        if (ri === ROW_B) {
          ri = 0;
          if (!processRow(row)) { framesBad++; st = SYNC1; }
          else if (++cnt === nRows) endFrame();
        }
        break;
    }
  }

  /* ---------------- Indicadores ---------------- */
  function hex(b) { return (b < 16 ? "0" : "") + b.toString(16).toUpperCase(); }
  function showHex(f) {
    var s = hex(f[0]) + " " + hex(f[1]) + " | " + hex(f[2]) + " " + hex(f[3]) + " | " +
            hex(f[4]) + " " + hex(f[5]) + " | " + hex(f[6]) + " " + hex(f[7]) + " |", i;
    for (i = 8; i < Math.min(f.length, 6 + ROW_B); i++) s += " " + hex(f[i]);
    if (f.length > 6 + ROW_B) s += " …";
    out.hex.textContent = s;
  }

  var tPrev = performance.now(), carry = 0;
  function loop(t) {
    var dt = Math.min((t - tPrev) / 1000, 0.25), rate = +speedIn.value, n;
    tPrev = t;
    if (rate <= 0) deliver(qLen);
    else { carry += rate * dt; n = Math.floor(carry); carry -= n; deliver(n); }
    if (!qLen) carry = 0;
    if (dirty) { tctx.putImageData(img, 0, 0); dirty = false; }
    out.queue.textContent = qLen.toLocaleString("es") + " B";
    out.eta.textContent = rate > 0 ? (qLen / rate).toFixed(1) + " s" : "0 s";
    out.ok.textContent = framesOk;
    out.bad.textContent = framesBad;
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
