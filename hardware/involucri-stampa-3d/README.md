# Involucri stampabili in 3D per i sensori

Involucri nuovi per i quattro sensori sperimentali che oggi stanno in cassette di legno, più una versione del sensore di distanza su asta da microfono (il "faretto"). **L'elettronica resta quella esistente**, cambia solo il contenitore.

![Anteprima dei cinque oggetti](anteprima.png)

> **Stato (29/12/2026): modello pronto per una stampa di prova. Nulla è stato ancora stampato.** Alcune quote sono stimate da foto o da schede di vendita e vanno misurate prima (vedi sotto). Prima di usarli con le persone, vanno controllati da qualcuno di qualificato.

## I cinque oggetti

| Oggetto | Componente riutilizzato | Com'è fatto |
|---|---|---|
| **Sensore di distanza** | sensore a due lenti (quasi certamente Benewake TFmini-S, riconosciuto da foto) + Nano 33 IoT, interruttore, pila 9V | testa orientabile da 60° verso l'alto a 15° verso il basso |
| **Pulsante** | pulsante a cupola blu + stessa elettronica | stessa base del sensore, pannello nervato |
| **Pad a percussione** | piezo | pianta ad arco, piano inclinato di 18°, piezo premuto contro la superficie colpita |
| **Joystick a cupola** | modulo joystick GHI Electronics | cupola che si inclina di circa 18° in tutte le direzioni; il peso della mano va su una calotta interna, non sullo stelo |
| **Faretto su asta** | stesso sensore di distanza ed elettronica | tubo da 66 × 136 mm con snodo a pomello, da avvitare su un'asta da microfono (3/8″). Circa 330 g con la pila |

Altre due forme per l'asta, "capsula" e "testa e zaino", sono solo idee: vedi la [pagina riassuntiva](../../docs/presentazioni/2026-12-29-involucri-sensori.pdf).

## File

- [`modello/`](modello/): sorgenti del modello (testo, linguaggio Partdown): `.part` i pezzi, `.asm` i montaggi, `.test` le prove di resistenza, `try_it.tab` la simulazione d'uso.
- Il modello si apre e si esporta (STL, 3MF, STEP) dalla pagina "Involucri sensori Pluto" su claude.ai, privata dell'autore.
- **Gli STL non sono qui di proposito**: vanno esportati dopo le misure, per non stampare quote provvisorie.

## Prove di resistenza (stime al computer)

PETG, margine minimo richiesto 2. Non coprono urti ripetuti, cadute e tenuta delle viti.

| Prova | Carico | Margine stimato |
|---|---|---|
| Colpo sul pulsante | 600 N | 3,9 |
| Mano sulla cupola, 10 ore | 300 N | 3,6 |
| Spinta laterale sulla testa del sensore | 200 N | 2,45 |
| Colpo sul pad | 500 N | 2,25 |
| Faretto: urto sullo snodo | 99 N in diagonale | 2,6 |
| Faretto: pomello stretto fino al contatto | 200 N | 3,2 |
| Faretto: urto sul tubo, a pomello ben stretto | 99 N in diagonale | 2,05 |

Nessun urto tra i pezzi nelle posizioni provate (cupola in 8 direzioni a circa 18°, testa del sensore in 4 posizioni, faretto in 3, estremi compresi). La verifica esatta su tutta la corsa non ha dato risposta.

## Rischi noti

- **Scivolano se non sono avvitati**: bastano circa 3 N di spinta laterale. Tutti hanno fori nell'anello per fissarli a una tavola.
- **Il disco del pad può rompersi**: con una stampa scadente cederebbe già a circa 450 N.
- **Piedini adesivi da 12 mm**: si possono staccare e ingoiare. Incollarli bene e controllarli.
- **Dadi dello sportello della pila**: fermarli con una goccia di colla, o possono cadere sulla scheda.

### Faretto su asta

- **L'asta può rovesciarsi**: è il rischio principale. Conti a mano, per una spinta in cima: circa 9 N con l'asta da tavolo disegnata (2,8 kg), 6-7 N con una da terra a base pesante, 2-3 N con un treppiede leggero. Da tavolo va bloccata con un morsetto; da terra servono base larga e sacchi di sabbia, messa dove non può cadere addosso a chi suona. Non è un appiglio.
- **Punta dell'asta**: solo 3/8″ lunga 12-17 mm. Una punta da 1/4″ passa nel dado senza fare presa: serve un adattatore metallico. L'asta vera va misurata.
- **Cordino di sicurezza**: legarlo dal foro della linguetta al palo, sotto il collare. Serve a tenere appeso il faretto se lo snodo cede o si svita.
- **Per puntare a destra o a sinistra si gira l'asta, non il faretto**, che altrimenti può svitarsi.
- **Snodo**: dado M6 autobloccante, pomello stretto prima di ogni uso.
- **Pila**: fusibile ripristinabile sul filo della clip e contatti dell'interruttore coperti con guaina.
- Il cavo va fermato lungo il palo.

## Stampa

- PETG, piatto di almeno 180 × 180 mm.
- Supporti per base elettronica, disco del pad, cupola e, in piccola parte, testa del sensore.
- La forcella dello snodo del faretto si stampa sdraiata sul dorso, il tubo in piedi con la tesa (brim). Nessuno dei cinque pezzi del faretto richiede supporti.
- Stampare per primo l'attacco dello stelo (`coupler`): è minuscolo e dice subito se la misura è giusta.

## Da misurare prima di stampare

- [ ] Stelo del joystick: larghezza (ipotesi 4,7 mm), spessore (1,2), sporgenza sopra il corpo metallico (circa 6)
- [ ] Pulsante: gambo (foro da 24,6), flangia (100), dado (37), profondità sotto il pannello (45)
- [ ] Scheda del joystick: 37 × 32, interasse fori 30 × 25
- [ ] Millefori con Arduino: 70 × 50, interasse fori 66 × 46, posizione della presa USB
- [ ] Interruttore: foro 19,2 × 13
- [ ] Sensore a due lenti: 42 mm con le alette, interasse viti 36, modello sull'etichetta
- [ ] Piezo: 27 (la sede accetta fino a 35)
- [ ] Cavi di pad e joystick: 5
- [ ] Asta: filetto e lunghezza della punta, diametro del collare, peso e larghezza della base
- [ ] Modello della stampante
