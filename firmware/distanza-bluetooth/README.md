# Sensore di distanza a batteria via Bluetooth — prototipo

Programma per l'Arduino Nano 33 IoT nella scatola del sensore a due lenti (Benewake famiglia TFmini, in I2C). Manda a Pluto la distanza in centimetri, sul canale **"Radar distanza"** (`radar`).

> **Stato (30/12/2026): funziona.** Provato sul tablet Freeski C12 insieme al [pulsante](../pulsante-bluetooth/): suonano entrambi.

Libreria: **ArduinoBLE 1.5.0**, come per il pulsante. L'area che suona va da `minCm` a `maxCm` del canale (oggi 5-80 cm) e si cambia dall'editor.

## Da verificare

- [x] Due letture identiche del programma originale, prima di caricare
- [x] Il modulo radio accetta il Bluetooth
- [x] Il sensore risponde: oggetto fermo, sempre 198 cm
- [ ] I centimetri sono giusti (confronto con un metro)
- [ ] Mano ferma: la nota non si ripete da sola
- [x] Pulsante e distanza insieme (ritardo non misurato)
- [ ] Durata della pila da 9V (questo sensore consuma più del pulsante)

## Il programma originale

Ricavato dalla scheda il 30/12/2026: rete WiFi `wifi-pluto`, distanza letta ogni 50 ms in I2C all'indirizzo `0x10`, inviata come messaggio OSC `/distance` a `192.168.1.60`, porta UDP 7600 (il pulsante usa la 7700). Copia solo in locale, in `hardware/custom-nano33-board/dump/distanza/`.
