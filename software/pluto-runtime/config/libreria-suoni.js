// Libreria di suoni pronti, divisi per tema: e' l'elenco che compare
// nell'editor (editor.html), alla voce "Scegli dalla libreria".
//
// I temi riprendono l'idea delle categorie del Soundbeam 6, ma i suoni sono
// originali, sintetizzati via codice (vedi assets/samples/gen-libreria.js),
// tranne gli Animali: registrazioni vere CC0 di BigSoundBank (vedi README.md).
//
// Per aggiungere un suono: copia il file in assets/samples/ e aggiungi qui
// una riga [percorso, nome leggibile, emoji].

window.PLUTO_LIBRERIA = (function () {
  const L = "assets/samples/libreria/";
  const S = "assets/samples/";
  return {
    "Strumenti": [
      [S + "campana.wav", "Campana", "🔔"],
      [S + "marimba.wav", "Marimba", "🎶"],
      [S + "legno.wav", "Legno", "🪵"],
      [S + "metallo.wav", "Metallo", "⚙️"],
      [S + "cristallo.wav", "Cristallo", "🔮"],
    ],
    "Natura": [
      [L + "pioggia.wav", "Pioggia", "🌧️"],
      [L + "vento.wav", "Vento", "💨"],
      [L + "onde.wav", "Onda del mare", "🌊"],
      [L + "tuono.wav", "Tuono", "⛈️"],
      [L + "ruscello.wav", "Ruscello", "🏞️"],
      [L + "uccellini.wav", "Uccellini", "🐦"],
    ],
    "Animali": [
      [L + "cane.wav", "Cane", "🐶"],
      [L + "gatto.wav", "Gatto", "🐱"],
      [L + "mucca.wav", "Mucca", "🐮"],
      [L + "pecora.wav", "Pecora", "🐑"],
      [L + "rana.wav", "Rana", "🐸"],
      [L + "grillo.wav", "Grillo", "🦗"],
    ],
    "Giungla": [
      [L + "scimmia.wav", "Scimmia", "🐵"],
      [L + "pappagallo.wav", "Pappagallo", "🦜"],
      [L + "leone.wav", "Leone", "🦁"],
      [L + "tamburi-giungla.wav", "Tamburi", "🪘"],
    ],
    "Boing, beep, bing": [
      [L + "boing.wav", "Boing", "🌀"],
      [L + "beep.wav", "Beep", "🤖"],
      [L + "bing.wav", "Bing", "🛎️"],
      [L + "scivolo.wav", "Fischio che sale", "🚀"],
    ],
    "Tubo a bolle": [
      [L + "bolla.wav", "Una bolla", "🫧"],
      [L + "bolle.wav", "Tante bolle", "🐠"],
    ],
    "Effetti sonori": [
      [L + "bussare.wav", "Bussare alla porta", "🚪"],
      [L + "magia.wav", "Magia", "✨"],
      [L + "fantasma.wav", "Fantasma", "👻"],
    ],
    "Il tempo": [
      [L + "tic-tac.wav", "Tic tac", "⏱️"],
      [L + "cucu.wav", "Orologio a cucù", "🕰️"],
      [L + "sveglia.wav", "Sveglia", "⏰"],
      [L + "rintocco.wav", "Rintocco", "⛪"],
    ],
    "Sport ed eventi": [
      [L + "fischietto.wav", "Fischietto", "🏁"],
      [L + "applausi.wav", "Applausi", "👏"],
      [L + "tromba-stadio.wav", "Tromba da stadio", "📣"],
      [L + "pallone.wav", "Pallone che rimbalza", "🏀"],
    ],
    "Compleanno e canzoni": [
      [L + "tanti-auguri.wav", "Tanti auguri", "🎂"],
      [L + "trombetta-festa.wav", "Trombetta da festa", "🥳"],
      [L + "fra-martino.wav", "Fra Martino", "🎵"],
      [L + "brilla-stellina.wav", "Brilla brilla stellina", "⭐"],
    ],
    "Balliamo": [
      [L + "ritmo-dance.wav", "Ritmo dance", "🕺"],
      [L + "cassa.wav", "Cassa", "🥁"],
      [L + "battito-mani.wav", "Battito di mani", "🙌"],
      [L + "synth-dance.wav", "Synth", "🎹"],
    ],
  };
})();
