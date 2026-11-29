---
layout: default
title: "Pizarra en LabVIEW con salida a pantalla TFT (STM32 + ST7789)"
---

[← Volver al portfolio](../portfolio)

# Pizarra en LabVIEW con salida a pantalla TFT (STM32 + ST7789)

Dibujo con el mouse en un panel de LabVIEW y el trazo aparece en una pantalla TFT ST7789 de 240×240 conectada a una Nucleo-F446RE. La PC manda por UART solo las partes de la imagen que cambiaron. El STM32 las recibe por DMA, revisa cada trama y escribe los píxeles en la pantalla por SPI.

<video src="../assets/img/stm32-tft-labview/demo-pizarra-tft.mp4" poster="../assets/img/stm32-tft-labview/poster.jpg" autoplay loop muted playsinline controls width="760"></video>
<p style="text-align:center"><em>Prueba real: a la izquierda la pantalla, a la derecha el panel de LabVIEW (video a velocidad ×2).</em></p>

## Cómo funciona

### Lado PC: LabVIEW

Partí del ejemplo de dibujo con mouse que trae LabVIEW y lo fui modificando hasta llegar a esta versión. El VI tiene tres bucles:

1. **Interfaz.** Atiende los eventos *Mouse Down* y *Mouse Move* del control Picture y dibuja con el color y grosor elegidos. Cada tres movimientos del mouse pasa la imagen al segundo bucle con un evento de usuario, para no saturar el enlace serie.
2. **Procesamiento.** Convierte la imagen de RGB888 a RGB565, el formato del ST7789, y divide los 57 600 píxeles en 3840 segmentos de 15 px. Como 240 = 16 × 15, cada segmento cae dentro de una sola fila de la pantalla. Compara cada segmento con la imagen anterior y guarda solo los que cambiaron, cada uno con su posición.
3. **Envío.** Arma la trama con cabecera y checksum y la escribe por VISA a 115 200 baudios.

<style>
.vi-viewer{margin:14px 0}
.vi-scroll{overflow:auto;border:1px solid #d0d7de;border-radius:6px;background:#fff}
.vi-stage{position:relative;width:100%}
.vi-stage>img{display:block;width:100%;height:auto;margin:0}
.vi-case{position:absolute}
.vi-case>img{position:absolute;left:0;top:0;width:100%;height:100%;margin:0}
.vi-hot{position:absolute;padding:0;border:0;background:rgba(255,200,0,.0);cursor:pointer;border-radius:2px;animation:vi-pulse 1.6s ease-in-out 4}
.vi-hot:hover,.vi-hot:focus{background:rgba(255,190,0,.45);outline:1px solid #d18f00}
@keyframes vi-pulse{50%{background:rgba(255,190,0,.55)}}
.vi-menu{display:none;position:absolute;z-index:5;margin:0;padding:2px 0;list-style:none;background:#fff;border:1px solid #888;box-shadow:0 2px 6px rgba(0,0,0,.25);font-size:12px;white-space:nowrap}
.vi-menu li{padding:2px 10px;cursor:pointer}
.vi-menu li:hover{background:#dbe9ff}
.vi-menu li.on{font-weight:600}
.vi-bar{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:13px;color:#57606a;margin-top:6px}
.vi-bar button{font-size:12px;padding:2px 10px;border:1px solid #aaa;border-radius:3px;background:#f6f8fa;cursor:pointer}
</style>

<div class="vi-viewer" data-w="2328" data-h="1252">
  <div class="vi-scroll"><div class="vi-stage">
    <img src="../assets/img/stm32-tft-labview/vi-diagrama.png" alt="Diagrama de bloques del VI">
    <div class="vi-case" data-x="459" data-y="25" data-cw="630" data-ch="559" data-prev="199,0,18,18" data-next="412,0,18,18" data-menu="398,0,14,18">
      <img src="../assets/img/stm32-tft-labview/vi-ev1-mouse-down.png" alt="[0] &quot;Picture 240x240&quot;: Mouse Down">
      <img src="../assets/img/stm32-tft-labview/vi-ev1-mouse-move.png" alt="[1] &quot;Picture 240x240&quot;: Mouse Move">
    </div>
    <div class="vi-case" data-x="383" data-y="741" data-cw="1050" data-ch="336" data-prev="435,0,17,18" data-next="597,0,17,18" data-menu="584,0,13,18">
      <img src="../assets/img/stm32-tft-labview/vi-ev2-image.png" alt="[0] <image>: User Event">
      <img src="../assets/img/stm32-tft-labview/vi-ev2-clear.png" alt="[1] &quot;Clear&quot;: Value Change">
    </div>
  </div></div>
  <div class="vi-bar"><span>Como en LabVIEW: haz clic en las flechas ◀ ▶ del selector de cada estructura de eventos para ver sus casos.</span><button type="button" class="vi-zoom">Ver a tamaño real</button></div>
</div>
<script src="../assets/js/vi-viewer.js"></script>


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

- **Verificar cada fila antes de dibujarla.** Hoy cada fila se dibuja apenas llega, y el checksum de la trama solo se compara al final: si hubo un error, la fila dañada ya está en pantalla y solo queda contada. Guardar la trama entera antes de dibujar no es opción, porque una trama completa ocupa unos 130 kB y el F446 tiene 128 kB de RAM. La salida es un CRC-16 por fila: se verifica cada fila de 34 bytes antes de dibujarla, y la PC reenvía las que fallen.
- **Una UART más rápida.** El cuello de botella son los 115 200 baudios; el puerto virtual del ST-Link acepta velocidades más altas.
- **SPI por DMA** mientras llega la siguiente fila, en lugar de la escritura bloqueante actual.

## Herramientas

STM32F446RE (Nucleo-64) · C con HAL · STM32CubeMX · Keil MDK-ARM · LabVIEW (eventos, VISA) · ST7789 240×240 · Fritzing
