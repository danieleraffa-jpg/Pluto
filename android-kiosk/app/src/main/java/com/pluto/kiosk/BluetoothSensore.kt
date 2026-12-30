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
 * Collega il pulsante a batteria (firmware/pulsante-bluetooth/) via Bluetooth LE.
 * Sta nell'app e non nella pagina perche' la WebView non offre Web Bluetooth.
 *
 * Cerca la scheda dal codice del servizio, si collega e, se il collegamento cade,
 * ricomincia da solo. Tutto gira sul thread principale: nessuna sincronizzazione.
 */
@SuppressLint("MissingPermission") // avvia() controlla i permessi prima di ogni uso
class BluetoothSensore(
    private val context: Context,
    private val onStato: (String) -> Unit,
    private val onSegnale: (Boolean) -> Unit,
) {
    private val handler = Handler(Looper.getMainLooper())
    // Separato: svuotare i timer di "handler" non deve buttare via segnali in arrivo.
    private val gattHandler = Handler(Looper.getMainLooper())
    private val adapter =
        (context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager)?.adapter
    private var attivo = false
    private var inScansione = false
    private var gatt: BluetoothGatt? = null
    private var premuto = false

    /** Uno tra: spento, permesso, non-disponibile, bluetooth-spento, cerca, collegamento, collegato. */
    var stato = SPENTO
        private set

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
        chiudiGatt()
        cambiaStato(SPENTO)
    }

    private fun cambiaStato(nuovo: String) {
        stato = nuovo
        onStato(nuovo)
    }

    private fun riprovaTra(ms: Long) {
        handler.removeCallbacksAndMessages(null)
        if (attivo) handler.postDelayed({ cerca() }, ms)
    }

    private fun cerca() {
        if (!attivo) return
        val scanner = adapter?.takeIf { it.isEnabled }?.bluetoothLeScanner
        if (scanner == null) {
            cambiaStato("bluetooth-spento")
            riprovaTra(PAUSA_MS)
            return
        }
        cambiaStato("cerca")
        val filtro = ScanFilter.Builder().setServiceUuid(ParcelUuid(UUID_SERVIZIO)).build()
        val opzioni = ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build()
        try {
            scanner.startScan(listOf(filtro), opzioni, scanCallback)
            inScansione = true
        } catch (e: Exception) {
            Log.w(TAG, "Ricerca non avviata", e)
        }
        // A cicli: Android declassa le ricerche lasciate accese troppo a lungo.
        handler.postDelayed({
            fermaScansione()
            riprovaTra(PAUSA_MS)
        }, DURATA_SCANSIONE_MS)
    }

    private fun fermaScansione() {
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
        if (!attivo || gatt != null) return
        fermaScansione()
        handler.removeCallbacksAndMessages(null)
        cambiaStato("collegamento")
        gatt = device.connectGatt(
            context, false, gattCallback,
            BluetoothDevice.TRANSPORT_LE, BluetoothDevice.PHY_LE_1M_MASK, gattHandler
        )
        if (gatt == null) return riprovaTra(PAUSA_MS)
        // Se il collegamento resta a meta' si ricomincia da capo.
        handler.postDelayed({ ricomincia("tempo scaduto") }, LIMITE_COLLEGAMENTO_MS)
    }

    private fun ricomincia(motivo: String) {
        Log.w(TAG, "Collegamento interrotto: $motivo")
        chiudiGatt()
        if (attivo) {
            cambiaStato("cerca")
            riprovaTra(1000)
        }
    }

    private fun chiudiGatt() {
        gatt?.disconnect()
        gatt?.close()
        gatt = null
        segnala(false) // mai lasciare un pulsante "premuto" se il collegamento cade
    }

    private fun segnala(nuovo: Boolean) {
        if (nuovo == premuto) return
        premuto = nuovo
        onSegnale(nuovo)
    }

    private val gattCallback = object : BluetoothGattCallback() {
        override fun onConnectionStateChange(g: BluetoothGatt, status: Int, newState: Int) {
            if (g !== gatt) return
            if (newState == BluetoothProfile.STATE_CONNECTED && status == BluetoothGatt.GATT_SUCCESS) {
                g.requestConnectionPriority(BluetoothGatt.CONNECTION_PRIORITY_HIGH) // meno ritardo
                g.discoverServices()
            } else if (newState == BluetoothProfile.STATE_DISCONNECTED) {
                ricomincia("stato $status")
            }
        }

        @Suppress("DEPRECATION") // le versioni nuove richiedono Android 13
        override fun onServicesDiscovered(g: BluetoothGatt, status: Int) {
            if (g !== gatt) return
            val caratteristica = g.getService(UUID_SERVIZIO)?.getCharacteristic(UUID_STATO)
            val notifiche = caratteristica?.getDescriptor(UUID_NOTIFICHE)
            if (caratteristica == null || notifiche == null) return ricomincia("servizio non trovato")
            g.setCharacteristicNotification(caratteristica, true)
            notifiche.value = BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE
            if (!g.writeDescriptor(notifiche)) ricomincia("notifiche non richieste")
        }

        override fun onDescriptorWrite(g: BluetoothGatt, d: BluetoothGattDescriptor, status: Int) {
            if (g !== gatt) return
            if (status != BluetoothGatt.GATT_SUCCESS) return ricomincia("notifiche rifiutate: $status")
            handler.removeCallbacksAndMessages(null)
            cambiaStato("collegato")
        }

        // Su Android 13+ il sistema passa comunque da qui, tramite la versione nuova.
        @Suppress("DEPRECATION", "OVERRIDE_DEPRECATION")
        override fun onCharacteristicChanged(g: BluetoothGatt, c: BluetoothGattCharacteristic) {
            if (g !== gatt || c.uuid != UUID_STATO) return
            segnala((c.value?.firstOrNull() ?: 0) != 0.toByte())
        }
    }

    companion object {
        const val SPENTO = "spento"
        private const val TAG = "PlutoBluetooth"
        private const val DURATA_SCANSIONE_MS = 25_000L
        private const val PAUSA_MS = 5_000L
        private const val LIMITE_COLLEGAMENTO_MS = 15_000L

        // Uguali a quelli in firmware/pulsante-bluetooth/pulsante-bluetooth.ino
        private val UUID_SERVIZIO = UUID.fromString("7a1c0001-5b0e-4c8f-9d53-2f6b8e41c7a0")
        private val UUID_STATO = UUID.fromString("7a1c0002-5b0e-4c8f-9d53-2f6b8e41c7a0")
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
