<style>
  body {
    font-family: 'Roboto', Arial, sans-serif;
    background: linear-gradient(to right, #f9f9f9, #eef2f3);
    color: #2c3e50;
    line-height: 1.6;
    margin: 40px;
  }
  h1, h2 {
    color: #2980b9;
  }
  .section {
    background: #fff;
    padding: 20px;
    margin: 20px 0;
    border-radius: 8px;
    box-shadow: 0 2px 5px rgba(0,0,0,0.1);
  }
</style>
  
<div class="section" style="text-align:center;">
  <strong>Electronics Engineer | Embedded Systems Developer | PCB & CAD Designer</strong>
</div>

## 👨‍💻 Sobre mí
Ingeniero electrónico especializado en **diseño de PCBs, programación de sistemas embebidos y modelado CAD 3D**.  
Experiencia en microcontroladores **Arduino, STM32, PIC y ESP32**, desarrollo en **C y Python**, y aplicaciones de adquisición de datos con **LabVIEW y myRIO**.  
Apasionado por crear soluciones robustas, documentadas y listas para producción.

## 🔧 Áreas de especialización
- Programación de sistemas embebidos con **Arduino, STM32, PIC, ESP32**.  
- Diseño y análisis de **PCBs con Altium Designer**, bajo normas IPC.  
- Desarrollo de aplicaciones de control y adquisición de datos con **LabVIEW**.  
- Modelamiento y simulación de sistemas mecánicos con **LabVIEW y MATLAB**.  
- Simulación de sistemas embebidos con **Proteus**.  
- Diseño 3D de piezas y ensambles con **Solid Edge, SolidWorks e Inventor**.  
- Implementación de **RTOS en microcontroladores** para control en tiempo real.  

## ⚙️ Proyectos Destacados
👉 **[Ver todos los proyectos](portfolio)**

- **[Pizarra LabVIEW → pantalla TFT con STM32](proyectos/stm32-tft-labview)**  
  Lo que se dibuja en un panel de **LabVIEW** aparece en una pantalla **ST7789** conectada a un **STM32F446**. Protocolo binario propio por UART con **DMA circular**, máquina de estados con resincronización y SPI a 45 Mbit/s.

- **[Control de motores con STM32: stepper y servo](proyectos/control-motores-stm32)**  
  Firmware en **C con HAL** sobre STM32F446: pulsos STEP por timer e interrupción, PWM del servo y protocolo binario por UART. Incluye driver propio para pantalla TFT ST7789 por SPI + DMA.

- **[PCB de activación de válvulas con circuito Spike & Hold y ESP32](proyectos/pcb-spike-hold-esp32)**  
  Diseño en **Altium Designer** según IPC-2221, aislamiento óptico y etapa de potencia para válvulas de 24 V. Placa fabricada y probada.

- **[Domótica IoT con ESP32, MQTT y LabVIEW](proyectos/esp32-mqtt-labview)**  
  **ESP32 con MicroPython** que publica un sensor por **MQTT** y recibe órdenes de paneles en **LabVIEW**. También con servidor web, BLE y REST.

- **[Sistema de seguimiento para colector térmico solar con myRIO y LabVIEW](proyectos/seguidor-solar-myrio)**  
  Prototipo construido y probado en campo: control de posición con realimentación de estados y PID sobre **NI myRIO** (LabVIEW RT y FPGA), cámara Pixy2 e IMU BMX055. Mecánica en **Solid Edge**.

### Otros proyectos

- **[Instrumentación y adquisición de datos con LabVIEW y myRIO](proyectos/instrumentacion-myrio-labview)**  
  Driver propio del IMU **BMX055** por I2C con filtro complementario y Savitzky-Golay, tacómetro en **FPGA** y reloj sincronizado con NIST, en **LabVIEW** sobre **NI myRIO**.

- **[Cámara térmica con sensor MLX90640 y myRIO](proyectos/camara-termica-myrio)**  
  Traducción a **LabVIEW** de la librería de calibración del sensor, lectura por **I2C** y visualización en tiempo real.

- **[Simulación de sistemas de control](proyectos/simulacion-control-matlab)**  
  Identificación de un motor DC, modelo no lineal del colector solar, realimentación de estados y PID de dos grados de libertad en **MATLAB/Simulink** y **LabVIEW**.

- **[Máquina de 3 ejes para un escaparate](proyectos/cnc-escaparate)**  
  Tres versiones: **PIC16F877A** en C con interpolación lineal, **Arduino** con drivers STEP/DIR y rediseño mecánico completo en **Solid Edge**.

- **[Diseño mecánico en CAD 3D](proyectos/diseno-mecanico-cad)**  
  Rack de telecomunicaciones en chapa y silla escalera, en **Solid Edge**.

## 🛠️ Habilidades Técnicas
- **Lenguajes:** C, C++, Python, Ladder, MATLAB, LabVIEW.  
- **Microcontroladores:** STM32, ESP32, PIC, Arduino.  
- **PCB & Electrónica:** Altium Designer, Proteus, MultiSim, EasyEDA.  
- **Periféricos y protocolos:** UART con DMA, SPI, I2C, MQTT.  
- **CAD 3D:** Solid Edge, SolidWorks, Inventor.  
- **Control & Simulación:** LabVIEW, MATLAB/Simulink, RTOS.  

## 🎓 Formación y Certificaciones
- **Ingeniería Electrónica – Univ. Mayor de San Andrés** (Mención en Sistemas de Control).  
- Curso de **Diseño de PCBs con Altium bajo normas IPC** (2024).  
- Curso de **IoT con Python – Cisco** (2023).  
- **LabVIEW Core 1 – National Instruments** (2020).  

## 📫 Contacto
- [GitHub](https://github.com/jalmolina)
- [LinkedIn](https://www.linkedin.com/in/juan-a-molina-l)
- Email: [jal.molina@gmail.com](mailto:jal.molina@gmail.com)
