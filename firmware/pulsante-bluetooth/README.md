# Pulsante a batteria via Bluetooth — prototipo

Programma per l'Arduino Nano 33 IoT già montato nel pulsante a cupola. Manda a Pluto un segnale Bluetooth LE alla pressione e uno al rilascio.

> **Stato (30/12/2026): funziona.** Provato con il pulsante vero e il tablet Freeski C12 (Android 15): si collega e il suono parte subito, a orecchio. Ritardo non misurato con strumenti.

## Come funziona

1. La scheda si annuncia come `Pluto-Pulsante`.
2. L'app Android ([`BluetoothSensore.kt`](../../android-kiosk/app/src/main/java/com/pluto/kiosk/BluetoothSensore.kt)) la trova, si collega e si ricollega da sola se il collegamento cade.
3. Pluto suona il canale **"Switch Arduino"** (`switchSeriale`), lo stesso dell'interruttore via cavo: il suono si cambia dall'editor.

Funziona solo dentro l'app Android, non in Chrome.

## Caricare il programma

Servono il pacchetto schede "Arduino SAMD Boards" e la libreria "ArduinoBLE" **versione 1.5.0** (non 2.x: richiede un firmware 3.0.0 del modulo radio, e su questa scheda non si avvia). **Il caricamento sostituisce il programma originale**: prima controllare che la copia ci sia (vedi sotto). Pila staccata quando la scheda è collegata al PC.

## Usarlo

1. Accendere il pulsante **senza premerlo**: in quel momento misura il valore a riposo.
2. In Pluto toccare **"Collega pulsante Bluetooth"** e dare il permesso (solo la prima volta). Su Android 11 o precedenti è il permesso di posizione, e la posizione del tablet deve essere accesa.
3. Le volte dopo si collega da solo.

## Da verificare

- [x] Il modulo radio accetta il Bluetooth (con ArduinoBLE 1.5.0)
- [x] Valori di A0: a riposo 1009-1023, premuto 29-60. Cinque pressioni su cinque lette, soglie attuali adatte
- [x] Ritardo tra pressione e suono accettabile a orecchio
- [ ] Colpi persi: una ventina di pressioni veloci
- [ ] Misura precisa del ritardo, se serve: filmare al rallentatore mano e tablet con l'audio
- [x] Funziona anche da lontano (distanza non misurata)
- [ ] Ricollegamento dopo spegnimento e uscita dalla portata
- [ ] La richiesta di permesso compare anche con lo schermo bloccato su Pluto
- [ ] Durata della pila da 9V

## Il programma originale

Ricavato dalla scheda il 30/12/2026: si collegava alla rete WiFi `wifi-pluto` e mandava di continuo la media di 10 letture di A0 come messaggio OSC `/btn/0` a `192.168.1.60`, porta UDP 7700.

Copia completa della memoria (256 KB) in `hardware/custom-nano33-board/dump/`, solo in locale perché contiene la password del WiFi. **Il ripristino non è mai stato provato.** Mai aprire la porta a 1200 baud e non premere "Carica" prima di avere la copia: per leggere la memoria si entra in modalità di caricamento con la doppia pressione del reset.
