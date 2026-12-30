package com.pluto.kiosk

import android.Manifest
import android.annotation.SuppressLint
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothGatt
import android.bluetooth.BluetoothGattCallback
import android.bluetooth.BluetoothGattCharacteristic
import android.bluetooth.BluetoothGattDescriptor
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.bluetooth.le.ScanCallback
import android.bluetooth.le.ScanFilter
import android.bluetooth.le.ScanResult
import android.bluetooth.le.ScanSettings
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.ParcelUuid
import android.util.Log
import java.util.UUID

/**
 * Collega via Bluetooth LE i sensori a batteria di Pluto (firmware/pulsante-bluetooth/ e
 * firmware/distanza-bluetooth/), uno per tipo. Sta nell'app e non nella pagina perche'
 * la WebView non offre Web Bluetooth.
 *
 * Tutte le schede annunciano lo stesso servizio; il tipo si riconosce dalla caratteristica
 * che offrono. Ci si collega a una scheda alla volta, poi si continua a cercare le altre.
 * Se un collegamento cade si ricomincia da soli. Tutto gira sul thread principale.
 */
@SuppressLint("MissingPermission") // avvia() controlla i permessi prima di ogni uso
class BluetoothSensori(
    private val context: Context,
    private val onStato: (stato: String, collegati: List<String>) -> Unit,
    private val onValore: (tipo: Tipo, valore: Int) -> Unit,
) {
    /** "nome" e' anche il nome della funzione chiamata nella pagina (vedi app.js). */
    enum class Tipo(val nome: String, uuid: String) {
        PULSANTE("pulsante", "7a1c0002-5b0e-4c8f-9d53-2f6b8e41c7a0"), // 1 premuto, 0 rilasciato
        DISTANZA("distanza", "7a1c0003-5b0e-4c8f-9d53-2f6b8e41c7a0"); // cm, 0 = nessuno

        val caratteristica: UUID = UUID.fromString(uuid)
    }

    private inner class Collegamento(val indirizzo: String) {
        var gatt: BluetoothGatt? = null
        var tipo: Tipo? = null // noto solo a collegamento riuscito
        var ultimo = 0
        val tempoScaduto = Runnable { chiudi(this, "tempo scaduto") }
    }

    private val handler = Handler(Looper.getMainLooper())
    private val adapter =
        (context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager)?.adapter
    private val collegamenti = mutableListOf<Collegamento>()
    private var attivo = false
    private var inScansione = false
    private val cercaRunnable = Runnable { cerca() }
    private val pausaRunnable = Runnable {
        fermaScansione()
        cercaTra(if (collegati().isEmpty()) PAUSA_MS else PAUSA_CON_COLLEGATI_MS)
    }

    /** Uno tra: spento, permesso, non-disponibile, bluetooth-spento, cerca, collegamento, collegato. */
    private var stato = "spento"

    private fun collegati() = collegamenti.mapNotNull { it.tipo }

    fun avvia() {
        if (attivo) return
        if (adapter == null) return cambiaStato("non-disponibile")
        if (!haPermessi(context)) return cambiaStato("permesso")
        attivo = true
        cerca()
    }

    fun ferma() {
        attivo = false
        handler.removeCallbacksAndMessages(null)
        fermaScansione()
        collegamenti.toList().forEach { libera(it) }
        cambiaStato("spento")
    }

    fun ripetiStato() = onStato(stato, collegati().map { it.nome })

    private fun cambiaStato(nuovo: String) {
        // Con almeno un sensore attivo si continua a cercare gli altri in silenzio.
        stato = if (collegati().isNotEmpty()) "collegato" else nuovo
        ripetiStato()
    }

    private fun cercaTra(ms: Long) {
        handler.removeCallbacks(cercaRunnable)
        if (attivo) handler.postDelayed(cercaRunnable, ms)
    }

    private fun cerca() {
        handler.removeCallbacks(cercaRunnable)
        if (!attivo || inScansione) return
        if (collegamenti.any { it.tipo == null }) return // si riparte alla fine di quel collegamento
        if (collegati().size == Tipo.entries.size) return // ci sono tutti
        val scanner = adapter?.takeIf { it.isEnabled }?.bluetoothLeScanner
        if (scanner == null) {
            cambiaStato("bluetooth-spento")
            return cercaTra(PAUSA_MS)
        }
        cambiaStato("cerca")
        val filtro = ScanFilter.Builder().setServiceUuid(ParcelUuid(UUID_SERVIZIO)).build()
        // Con un sensore gia' in uso la ricerca va piano, per non ritardarne i segnali.
        val modo = if (collegati().isEmpty()) ScanSettings.SCAN_MODE_LOW_LATENCY
        else ScanSettings.SCAN_MODE_LOW_POWER
        try {
            scanner.startScan(
                listOf(filtro), ScanSettings.Builder().setScanMode(modo).build(), scanCallback
            )
            inScansione = true
        } catch (e: Exception) {
            Log.w(TAG, "Ricerca non avviata", e)
        }
        // A cicli: Android declassa le ricerche lasciate accese troppo a lungo.
        handler.postDelayed(pausaRunnable, DURATA_SCANSIONE_MS)
    }

    private fun fermaScansione() {
        handler.removeCallbacks(pausaRunnable)
        if (!inScansione) return
        inScansione = false
        try {
            adapter?.bluetoothLeScanner?.stopScan(scanCallback)
        } catch (e: Exception) {
            Log.w(TAG, "Ricerca non fermata", e)
        }
    }

    private val scanCallback = object : ScanCallback() {
        override fun onScanResult(callbackType: Int, result: ScanResult) {
            handler.post { collega(result.device) }
        }

        override fun onScanFailed(errorCode: Int) {
            Log.w(TAG, "Ricerca fallita: $errorCode")
        }
    }

    private fun collega(device: BluetoothDevice) {
        if (!attivo || !inScansione) return // annuncio arrivato dopo la fine della ricerca
        if (collegamenti.any { it.indirizzo == device.address }) return
        fermaScansione()
        val c = Collegamento(device.address)
        collegamenti.add(c)
        cambiaStato("collegamento")
        c.gatt = device.connectGatt(
            context, false, Ascolto(c),
            BluetoothDevice.TRANSPORT_LE, BluetoothDevice.PHY_LE_1M_MASK, handler
        )
        if (c.gatt == null) return chiudi(c, "collegamento non avviato")
        handler.postDelayed(c.tempoScaduto, LIMITE_COLLEGAMENTO_MS)
    }

    private fun chiudi(c: Collegamento, motivo: String) {
        if (c !in collegamenti) return
        Log.w(TAG, "Collegamento chiuso (${c.tipo?.nome ?: c.indirizzo}): $motivo")
        libera(c)
        cambiaStato("cerca")
        cercaTra(1000)
    }

    private fun libera(c: Collegamento) {
        handler.removeCallbacks(c.tempoScaduto)
        collegamenti.remove(c)
        c.gatt?.disconnect()
        c.gatt?.close()
        ricevi(c, 0) // mai lasciare un suono acceso se il collegamento cade
    }

    private fun ricevi(c: Collegamento, valore: Int) {
        val tipo = c.tipo ?: return
        if (valore == c.ultimo) return
        c.ultimo = valore
        onValore(tipo, valore)
    }

    private inner class Ascolto(private val c: Collegamento) : BluetoothGattCallback() {
        override fun onConnectionStateChange(g: BluetoothGatt, status: Int, newState: Int) {
            if (c !in collegamenti) return
            if (newState == BluetoothProfile.STATE_CONNECTED && status == BluetoothGatt.GATT_SUCCESS) {
                g.requestConnectionPriority(BluetoothGatt.CONNECTION_PRIORITY_HIGH) // meno ritardo
                g.discoverServices()
            } else if (newState == BluetoothProfile.STATE_DISCONNECTED) {
                chiudi(c, "stato $status")
            }
        }

        @Suppress("DEPRECATION") // le versioni nuove richiedono Android 13
        override fun onServicesDiscovered(g: BluetoothGatt, status: Int) {
            if (c !in collegamenti) return
            val caratteristica = g.getService(UUID_SERVIZIO)?.characteristics
                ?.firstOrNull { trovata -> Tipo.entries.any { it.caratteristica == trovata.uuid } }
            val notifiche = caratteristica?.getDescriptor(UUID_NOTIFICHE)
            if (caratteristica == null || notifiche == null) return chiudi(c, "sensore non riconosciuto")
            g.setCharacteristicNotification(caratteristica, true)
            notifiche.value = BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE
            if (!g.writeDescriptor(notifiche)) chiudi(c, "notifiche non richieste")
        }

        override fun onDescriptorWrite(g: BluetoothGatt, d: BluetoothGattDescriptor, status: Int) {
            if (c !in collegamenti) return
            val tipo = Tipo.entries.firstOrNull { it.caratteristica == d.characteristic.uuid }
            if (status != BluetoothGatt.GATT_SUCCESS || tipo == null) {
                return chiudi(c, "notifiche rifiutate: $status")
            }
            if (tipo in collegati()) return chiudi(c, "c'e' gia' un sensore di tipo ${tipo.nome}")
            handler.removeCallbacks(c.tempoScaduto)
            c.tipo = tipo
            cambiaStato("collegato")
            cercaTra(PAUSA_MS) // ce ne sono altri?
        }

        // Su Android 13+ il sistema passa comunque da qui, tramite la versione nuova.
        @Suppress("DEPRECATION", "OVERRIDE_DEPRECATION")
        override fun onCharacteristicChanged(g: BluetoothGatt, ch: BluetoothGattCharacteristic) {
            if (c !in collegamenti || ch.uuid != c.tipo?.caratteristica) return
            val byte = ch.value ?: return
            // Numero senza segno, dal byte meno significativo: 1 byte il pulsante, 2 la distanza.
            ricevi(c, byte.foldIndexed(0) { i, tot, b -> tot or ((b.toInt() and 0xFF) shl (8 * i)) })
        }
    }

    companion object {
        private const val TAG = "PlutoBluetooth"
        private const val DURATA_SCANSIONE_MS = 25_000L
        private const val PAUSA_MS = 5_000L
        private const val PAUSA_CON_COLLEGATI_MS = 20_000L
        private const val LIMITE_COLLEGAMENTO_MS = 15_000L

        // Uguale nei programmi delle schede (firmware/*-bluetooth/)
        private val UUID_SERVIZIO = UUID.fromString("7a1c0001-5b0e-4c8f-9d53-2f6b8e41c7a0")
        private val UUID_NOTIFICHE = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb") // standard

        /** Fino ad Android 11 la ricerca Bluetooth richiede il permesso di posizione. */
        val PERMESSI: Array<String> =
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                arrayOf(Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.BLUETOOTH_CONNECT)
            } else {
                arrayOf(Manifest.permission.ACCESS_FINE_LOCATION)
            }

        fun haPermessi(context: Context): Boolean = PERMESSI.all {
            context.checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED
        }
    }
}
