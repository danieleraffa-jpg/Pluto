// Pluto — sensore di distanza a batteria via Bluetooth (BLE). PROTOTIPO.
//
// Scheda: Arduino Nano 33 IoT gia' montata nella scatola del sensore.
// Sensore: Benewake della famiglia TFmini, collegato in I2C (ricavato dal
// programma originale, che mandava i centimetri via WiFi 20 volte al secondo).
// Libreria: ArduinoBLE 1.5.0 (la 2.x non si avvia con firmware radio vecchi).
//
// Manda la distanza in cm quando cambia davvero, 0 quando non vede nulla.
// Stesso servizio del pulsante, caratteristica diversa: e' da quella che
// l'app Android (BluetoothSensori.kt) capisce che sensore e'.

#include <ArduinoBLE.h>
#include <Wire.h>

const char NOME[] = "Pluto-Distanza";
const char UUID_SERVIZIO[] = "7a1c0001-5b0e-4c8f-9d53-2f6b8e41c7a0";
const char UUID_DISTANZA[] = "7a1c0003-5b0e-4c8f-9d53-2f6b8e41c7a0";

// Stessi pin LED del pulsante (stesso schema nel programma originale).
const int PIN_LED_STATO = 6;
const int PIN_LED_B = 7;
const int PIN_LED_AVVIO = 8;

const byte INDIRIZZO = 0x10;
const byte CHIEDI_CM[] = {0x5A, 0x05, 0x00, 0x01, 0x60};
const byte CENTO_AL_SECONDO[] = {0x5A, 0x06, 0x03, 0x64, 0x00, 0xC7};

const unsigned long OGNI_MS = 10;
// Sotto questo cambiamento non si manda nulla: evita che una mano ferma al
// confine tra due note le faccia suonare a raffica.
const int CAMBIO_MINIMO_CM = 2;
// Sotto questa intensita' la misura non e' affidabile (scheda tecnica).
const unsigned int SEGNALE_MINIMO = 100;
// Letture non valide di fila prima di dire "non c'e' nessuno".
const int VUOTE_PRIMA_DI_ZERO = 5;

BLEService servizio(UUID_SERVIZIO);
BLEUnsignedShortCharacteristic distanza(UUID_DISTANZA, BLERead | BLENotify);

int inviata = 0;
int vuote = 0;
bool collegato = false;
unsigned long ultimaLettura = 0;
unsigned long ultimaStampa = 0;
unsigned int intensita = 0;

void comando(const byte* dati, size_t lunghezza) {
  Wire.beginTransmission(INDIRIZZO);
  Wire.write(dati, lunghezza);
  Wire.endTransmission();
}

// Centimetri, 0 = niente davanti o segnale debole, -1 = il sensore non risponde.
int leggiCm() {
  comando(CHIEDI_CM, sizeof(CHIEDI_CM));
  if (Wire.requestFrom(INDIRIZZO, (size_t)9) != 9) return -1;
  byte r[9];
  for (int i = 0; i < 9; i++) r[i] = Wire.read();
  byte somma = 0;
  for (int i = 0; i < 8; i++) somma += r[i];
  if (r[0] != 0x59 || r[1] != 0x59 || somma != r[8]) return -1;
  int cm = (int16_t)(r[2] | (r[3] << 8));
  intensita = r[4] | (r[5] << 8);
  if (cm <= 0 || intensita < SEGNALE_MINIMO || intensita == 65535) return 0;
  return cm;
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

  Wire.begin();
  delay(500);  // il sensore ha bisogno di un attimo dopo l'accensione
  comando(CENTO_AL_SECONDO, sizeof(CENTO_AL_SECONDO));  // non viene salvato: vale fino allo spegnimento

  while (!BLE.begin()) {
    Serial.println("Bluetooth non avviato");
    delay(2000);
  }
  BLE.setLocalName(NOME);
  BLE.setDeviceName(NOME);
  BLE.setAdvertisedService(servizio);
  servizio.addCharacteristic(distanza);
  BLE.addService(servizio);
  distanza.writeValue(0);
  BLE.setConnectionInterval(6, 12);  // 7,5-15 ms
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

  if (millis() - ultimaLettura < OGNI_MS) return;
  ultimaLettura = millis();
  int cm = leggiCm();

  if (cm > 0) {
    vuote = 0;
    if (inviata == 0 || abs(cm - inviata) >= CAMBIO_MINIMO_CM) {
      inviata = cm;
      distanza.writeValue((uint16_t)cm);
    }
  } else if (inviata != 0 && ++vuote >= VUOTE_PRIMA_DI_ZERO) {
    inviata = 0;
    distanza.writeValue(0);
  }

  if (Serial && millis() - ultimaStampa >= 500) {
    ultimaStampa = millis();
    if (cm < 0) {
      Serial.println("Il sensore non risponde");
    } else {
      Serial.print("cm=");
      Serial.print(cm);
      Serial.print(" intensita=");
      Serial.println(intensita);
    }
  }
}
