// Pluto — pulsante a batteria via Bluetooth (BLE). PROTOTIPO.
//
// Scheda: Arduino Nano 33 IoT (quella gia' montata nel pulsante a cupola).
// Libreria: ArduinoBLE 1.5.0 (la 2.x non si avvia con il firmware radio di questa scheda).
//
// Sostituisce il programma originale, che mandava il valore di A0 via WiFi.
// Qui si manda solo cio' che serve: 1 alla pressione, 0 al rilascio. L'app
// Android di Pluto (BluetoothSensori.kt) trova la scheda dal codice del
// servizio qui sotto e si collega da sola: gli UUID devono restare uguali
// nei due file.
//
// ATTENZIONE: all'accensione il pulsante NON va premuto. La scheda misura
// in quel momento il valore "a riposo" di A0 e riconosce la pressione come
// uno scostamento da li', in qualunque verso (non sappiamo come e' cablato).

#include <ArduinoBLE.h>

const char NOME[] = "Pluto-Pulsante";
const char UUID_SERVIZIO[] = "7a1c0001-5b0e-4c8f-9d53-2f6b8e41c7a0";
const char UUID_STATO[]    = "7a1c0002-5b0e-4c8f-9d53-2f6b8e41c7a0";

// Pin ricavati dalla copia del programma originale.
const int PIN_PULSANTE = A0;
const int PIN_LED_STATO = 6;   // l'originale: forte = non collegato, fioco = collegato
const int PIN_LED_B = 7;
const int PIN_LED_AVVIO = 8;   // acceso solo durante l'avvio

// Scostamento da riposo, su una scala 0-1023. Due soglie diverse evitano
// che il segnale "balli" a meta' corsa. Da ritoccare con il Monitor Seriale.
const int SOGLIA_PREMUTO = 150;
const int SOGLIA_RILASCIATO = 80;
// Dopo un cambio di stato si ignorano i rimbalzi del contatto. La prima
// variazione parte subito: questo tempo non aggiunge ritardo al suono.
const unsigned long ANTIRIMBALZO_MS = 30;

BLEService servizio(UUID_SERVIZIO);
BLEByteCharacteristic stato(UUID_STATO, BLERead | BLENotify);

int riposo = 0;
bool premuto = false;
bool collegato = false;
unsigned long ultimoCambio = 0;
unsigned long ultimaStampa = 0;

int misuraRiposo() {
  long somma = 0;
  for (int i = 0; i < 100; i++) {
    somma += analogRead(PIN_PULSANTE);
    delay(5);
  }
  return somma / 100;
}

void mostraCollegamento(bool attivo) {
  analogWrite(PIN_LED_STATO, attivo ? 5 : 255);
}

void setup() {
  Serial.begin(9600);
  pinMode(PIN_LED_STATO, OUTPUT);
  pinMode(PIN_LED_B, OUTPUT);
  pinMode(PIN_LED_AVVIO, OUTPUT);
  digitalWrite(PIN_LED_B, LOW);
  digitalWrite(PIN_LED_AVVIO, HIGH);

  riposo = misuraRiposo();

  while (!BLE.begin()) {
    Serial.println("Bluetooth non avviato: il firmware del modulo radio potrebbe essere vecchio");
    delay(2000);
  }

  BLE.setLocalName(NOME);
  BLE.setDeviceName(NOME);
  BLE.setAdvertisedService(servizio);
  servizio.addCharacteristic(stato);
  BLE.addService(servizio);
  stato.writeValue(0);
  // Chiede scambi ogni 7,5-15 ms (unita' da 1,25 ms): meno ritardo.
  BLE.setConnectionInterval(6, 12);
  BLE.advertise();

  digitalWrite(PIN_LED_AVVIO, LOW);
  mostraCollegamento(false);
}

void loop() {
  BLE.poll();

  bool ora = BLE.connected();
  if (ora != collegato) {
    collegato = ora;
    mostraCollegamento(collegato);
    Serial.println(collegato ? "Collegato" : "In attesa del tablet");
  }

  int valore = analogRead(PIN_PULSANTE);
  int scostamento = abs(valore - riposo);
  bool nuovo = premuto ? scostamento > SOGLIA_RILASCIATO : scostamento > SOGLIA_PREMUTO;

  if (nuovo != premuto && millis() - ultimoCambio >= ANTIRIMBALZO_MS) {
    premuto = nuovo;
    ultimoCambio = millis();
    stato.writeValue(premuto ? 1 : 0);  // se il tablet e' collegato, parte la notifica
    Serial.println(premuto ? "PREMUTO" : "RILASCIATO");
  }

  // Per regolare le soglie: Monitor Seriale a 9600.
  if (Serial && millis() - ultimaStampa >= 500) {
    ultimaStampa = millis();
    Serial.print("A0=");
    Serial.print(valore);
    Serial.print(" riposo=");
    Serial.println(riposo);
  }
}
