---
layout: default
title: "Pizarra en LabVIEW con salida a pantalla TFT (STM32 + ST7789)"
---

[← Volver al portfolio](../portfolio)

# Pizarra en LabVIEW con salida a pantalla TFT (STM32 + ST7789)

Dibujo con el mouse en un panel de LabVIEW y el trazo aparece en una pantalla TFT ST7789 de 240×240 conectada a una Nucleo-F446RE. La PC manda por UART solo las partes de la imagen que cambiaron. El STM32 las recibe por DMA, revisa cada trama y escribe los píxeles en la pantalla por SPI.

<video src="../assets/img/stm32-tft-labview/demo-pizarra-tft.mp4" poster="../assets/img/stm32-tft-labview/poster.jpg" autoplay loop muted playsinline controls width="760"></video>
<p style="text-align:center"><em>Prueba real: a la izquierda la pantalla, a la derecha el panel de LabVIEW (video a velocidad ×2).</em></p>

## Pruébalo aquí

Este simulador corre en el navegador con el mismo protocolo, la misma conversión de color y la misma máquina de estados que el firmware, pasados a JavaScript. Dibuja en el panel de la izquierda.

A 115 200 baudios la pantalla se atrasa si dibujas rápido, igual que en el montaje real. Con **Enviar imagen completa** se ve por qué había que mandar solo los cambios: son 130 kB y más de 11 s de transmisión.

<style>
#tft-sim{display:flex;flex-wrap:wrap;gap:18px;justify-content:center;align-items:flex-start;margin:16px 0 8px;font-size:14px}
#tft-sim .sim-pc{background:#d6d6d6;border:1px solid #9a9a9a;border-radius:4px;padding:10px 12px;box-shadow:0 2px 4px rgba(0,0,0,.15)}
#tft-sim .sim-title{font-weight:600;margin-bottom:6px;color:#333}
#tft-sim canvas{width:260px;height:260px;display:block}
#sim-pc{background:#fff;border:2px inset #bbb;cursor:crosshair;touch-action:none}
#tft-sim .sim-ctrl{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px;max-width:264px}
#tft-sim button{font-size:13px;padding:3px 10px;border:1px solid #888;border-radius:3px;background:linear-gradient(#fafafa,#ddd);cursor:pointer}
#tft-sim .sim-board{background:#1d3f8f;border-radius:10px;padding:26px 16px 30px;position:relative;box-shadow:0 2px 6px rgba(0,0,0,.3)}
#tft-sim .sim-board:before{content:"GND VCC SCL SDA RES DC BLK";position:absolute;top:7px;left:0;right:0;text-align:center;color:#dfe6f5;font-size:10px;letter-spacing:.5px}
#tft-sim .sim-board:after{content:"240×240 IPS · ST7789";position:absolute;bottom:8px;left:0;right:0;text-align:center;color:#dfe6f5;font-size:11px}
#sim-tft{border:6px solid #111;image-rendering:pixelated}
#tft-sim .sim-stats{width:100%;max-width:560px;margin:0 auto}
#tft-sim .sim-stats table{display:table;width:100%;font-size:13px}
#tft-sim .sim-stats td{padding:3px 8px}
#st-hex{font-family:monospace;font-size:12px;word-break:break-all;background:#f6f8fa;padding:6px 8px;border-radius:4px}
</style>

<div id="tft-sim">
  <div class="sim-pc">
    <div class="sim-title">Panel LabVIEW (PC)</div>
    <canvas id="sim-pc" width="240" height="240"></canvas>
    <div class="sim-ctrl">
      <label>Color <input type="color" id="sim-color" value="#7a4a57"></label>
      <label>Grosor <input type="range" id="sim-width" min="1" max="20" value="4" style="width:80px"></label>
      <button type="button" id="sim-clear">Clear</button>
      <button type="button" id="sim-full">Enviar imagen completa</button>
      <label>UART
        <select id="sim-speed">
          <option value="11520" selected>115 200 baudios (real)</option>
          <option value="92160">×8</option>
          <option value="0">sin límite</option>
        </select>
      </label>
    </div>
  </div>
  <div class="sim-board"><canvas id="sim-tft" width="240" height="240"></canvas></div>
  <div class="sim-stats">
    <table>
      <tr><td>Segmentos en la última trama</td><td id="st-segs">0</td><td>Tamaño de la trama</td><td id="st-size">0 B</td></tr>
      <tr><td>Bytes en cola de la UART</td><td id="st-queue">0 B</td><td>Tiempo para vaciarla</td><td id="st-eta">0 s</td></tr>
      <tr><td>Tramas correctas</td><td id="st-ok">0</td><td>Tramas con error</td><td id="st-bad">0</td></tr>
    </table>
    <div>Inicio de la última trama (cabecera | N | CHK | primera fila):</div>
    <div id="st-hex">—</div>
  </div>
</div>
<script src="../assets/js/tft-sim.js"></script>

## Cómo funciona

### Lado PC: LabVIEW

Partí del ejemplo de dibujo con mouse que trae LabVIEW y lo fui modificando hasta llegar a esta versión. El VI tiene tres bucles:

1. **Interfaz.** Atiende los eventos *Mouse Down* y *Mouse Move* del control Picture y dibuja con el color y grosor elegidos. Cada tres movimientos del mouse pasa la imagen al segundo bucle con un evento de usuario, para no saturar el enlace serie.
2. **Procesamiento.** Convierte la imagen de RGB888 a RGB565, el formato del ST7789, y divide los 57 600 píxeles en 3840 segmentos de 15 px. Como 240 = 16 × 15, cada segmento cae dentro de una sola fila de la pantalla. Compara cada segmento con la imagen anterior y guarda solo los que cambiaron, cada uno con su posición.
3. **Envío.** Arma la trama con cabecera y checksum y la escribe por VISA a 115 200 baudios.

<details>
<summary>Ver el diagrama de bloques completo del VI</summary>
<img src="../assets/img/stm32-tft-labview/vi-diagrama-completo.png" alt="Diagrama de bloques del VI">
</details>

### Protocolo

```
Trama:  AA 55 | N (U16) | CHK (U16) | N filas
Fila:   POS (U16) + 16 píxeles RGB565 (U16)  = 34 bytes
        big-endian; CHK = suma de 16 bits de POS y de los píxeles de todas las filas
        fila = POS / 16, columna = (POS % 16) × 15; se dibujan 15 píxeles
        POS = 0xFFFF: borrar la pantalla (botón Clear)
```

Mandar la pantalla completa son 3840 filas, unos 130 kB, más de 11 s a 115 200 baudios. Un trazo corto cambia unas decenas de segmentos y llega en milisegundos.

### Firmware: STM32F446RE en C con HAL

- **Recepción.** USART2 a 115 200 8N1 con DMA en modo circular sobre un buffer de 2 KB. El bucle principal lee el contador del DMA para saber hasta dónde escribió y procesa solo los bytes nuevos. No hay una interrupción por cada byte.
- **Máquina de estados** con cuatro estados: SYNC1, SYNC2, HEADER y ROWS. Se resincroniza sola: acepta `AA AA 55`, descarta un N imposible o una posición fuera de rango, y si una trama queda a medias más de 200 ms vuelve a buscar `AA 55`.
- **Errores de UART.** Si hay overrun o error de trama, HAL detiene el DMA. El callback solo levanta una bandera y el bucle principal reinicia la recepción.
- **Dibujo.** Cada fila válida se escribe de inmediato: ventana de direcciones de 15×1 px y datos por SPI1 a 45 Mbit/s, con el núcleo a 180 MHz. El driver del ST7789 es propio.
- **Diagnóstico.** Contadores de tramas correctas y con error, resincronizaciones, timeouts y errores de UART, para verlos en el Watch de Keil mientras corre.

### Conexiones

El módulo de 240×240 no tiene pin CS, así que el SPI trabaja en modo 3 (CPOL = 1, CPHA = 1). SCL va a PA5, SDA a PA7, RES a PA0 y DC a PA1. La UART es la del ST-Link de la Nucleo, que aparece en la PC como un puerto COM.

![Conexiones de la Nucleo-F446RE con el módulo ST7789 (Fritzing)](../assets/img/stm32-tft-labview/conexiones-fritzing.png){: width="640"}

## Qué mejoraría

- **Verificar antes de dibujar.** Hoy cada fila se dibuja al llegar y el checksum solo se cuenta al final. Con un buffer por trama, una trama dañada se descartaría entera o se pediría de nuevo.
- **Una UART más rápida.** El cuello de botella son los 115 200 baudios; el puerto virtual del ST-Link acepta velocidades más altas.
- **SPI por DMA** mientras llega la siguiente fila, en lugar de la escritura bloqueante actual.
- **CRC-16** en lugar de una suma simple.

## Herramientas

STM32F446RE (Nucleo-64) · C con HAL · STM32CubeMX · Keil MDK-ARM · LabVIEW (eventos, VISA) · ST7789 240×240 · Fritzing
