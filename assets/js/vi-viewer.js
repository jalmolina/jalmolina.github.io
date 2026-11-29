/* Visor de diagrama de bloques de LabVIEW con estructuras de eventos navegables.
 * Cada .vi-case se superpone a una estructura de eventos del diagrama completo.
 * Las zonas de clic coinciden con las flechas (y el triángulo) del selector de casos,
 * como en LabVIEW. Coordenadas en píxeles de las imágenes originales.
 */
(function () {
  "use strict";
  function pct(a, b) { return (100 * a / b) + "%"; }

  document.querySelectorAll(".vi-viewer").forEach(function (v) {
    var W = +v.dataset.w, H = +v.dataset.h;
    var stage = v.querySelector(".vi-stage");

    v.querySelectorAll(".vi-case").forEach(function (c) {
      var x = +c.dataset.x, y = +c.dataset.y, w = +c.dataset.cw, h = +c.dataset.ch;
      var imgs = c.querySelectorAll("img"), n = imgs.length, i = 0;
      c.style.left = pct(x, W); c.style.top = pct(y, H);
      c.style.width = pct(w, W); c.style.height = pct(h, H);

      function show(k) {
        i = (k + n) % n;
        imgs.forEach(function (im, j) { im.style.visibility = j === i ? "visible" : "hidden"; });
        menu.querySelectorAll("li").forEach(function (li, j) { li.className = j === i ? "on" : ""; });
      }
      function zone(spec, cls, title, fn) {
        var p = spec.split(",").map(Number), b = document.createElement("button");
        b.type = "button"; b.className = "vi-hot " + cls; b.title = title; b.setAttribute("aria-label", title);
        b.style.left = pct(p[0], w); b.style.top = pct(p[1], h);
        b.style.width = pct(p[2], w); b.style.height = pct(p[3], h);
        b.addEventListener("click", function (e) { e.stopPropagation(); fn(); });
        c.appendChild(b);
        return p;
      }

      var menu = document.createElement("ul");
      menu.className = "vi-menu";
      imgs.forEach(function (im, j) {
        var li = document.createElement("li");
        li.textContent = im.alt;
        li.addEventListener("click", function (e) { e.stopPropagation(); show(j); menu.style.display = "none"; });
        menu.appendChild(li);
      });

      zone(c.dataset.prev, "vi-prev", "Caso anterior", function () { show(i - 1); });
      zone(c.dataset.next, "vi-next", "Caso siguiente", function () { show(i + 1); });
      var mp = zone(c.dataset.menu, "vi-drop", "Lista de casos", function () {
        menu.style.display = menu.style.display === "block" ? "none" : "block";
      });
      menu.style.left = pct(mp[0] - 180, w); menu.style.top = pct(mp[1] + mp[3], h);
      c.appendChild(menu);
      document.addEventListener("click", function () { menu.style.display = "none"; });
      show(0);
    });

    var zoom = v.querySelector(".vi-zoom");
    if (zoom) zoom.addEventListener("click", function () {
      var big = v.classList.toggle("vi-big");
      stage.style.width = big ? W + "px" : "";
      zoom.textContent = big ? "Ajustar al ancho" : "Ver a tamaño real";
    });
  });
})();
