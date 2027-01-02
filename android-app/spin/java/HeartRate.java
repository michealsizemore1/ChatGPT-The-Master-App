package com.sizemore.spin;

import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCallback;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattDescriptor;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanFilter;
import android.bluetooth.le.ScanResult;
import android.bluetooth.le.ScanSettings;
import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelUuid;
import java.util.Collections;
import java.util.UUID;

/** ❤️ Standard Bluetooth heart-rate strap (Polar H10 and others). Reconnects by itself while a ride is on. */
@SuppressLint("MissingPermission")
final class HeartRate {
    interface Listener { void bpm(int bpm); void state(String state, String name); }

    private static final UUID SERVICE = UUID.fromString("0000180d-0000-1000-8000-00805f9b34fb");
    private static final UUID MEASURE = UUID.fromString("00002a37-0000-1000-8000-00805f9b34fb");
    private static final UUID CCC = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb");

    private final Context ctx;
    private final Listener out;
    private final Handler main = new Handler(Looper.getMainLooper());
    private BluetoothLeScanner scanner;
    private BluetoothGatt gatt;
    private boolean wanted = false;

    HeartRate(Context c, Listener l) { ctx = c.getApplicationContext(); out = l; }

    void start() {
        wanted = true;
        if (gatt != null || scanner != null) return;
        scan();
    }

    void stop() {
        wanted = false;
        main.removeCallbacksAndMessages(null);
        stopScan();
        close();
        out.state("off", "");
    }

    private void scan() {
        if (!wanted) return;
        try {
            BluetoothManager bm = (BluetoothManager) ctx.getSystemService(Context.BLUETOOTH_SERVICE);
            BluetoothAdapter a = bm == null ? null : bm.getAdapter();
            if (a == null || !a.isEnabled()) { out.state("btoff", ""); return; }
            scanner = a.getBluetoothLeScanner();
            if (scanner == null) { out.state("btoff", ""); return; }
            out.state("scan", "");
            scanner.startScan(Collections.singletonList(new ScanFilter.Builder().setServiceUuid(new ParcelUuid(SERVICE)).build()),
                    new ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build(), found);
            main.postDelayed(giveUp, 30000);
        } catch (SecurityException e) { scanner = null; out.state("denied", ""); }
    }

    private final Runnable giveUp = new Runnable() { @Override public void run() { stopScan(); out.state("none", ""); } };

    private void stopScan() {
        main.removeCallbacks(giveUp);
        try { if (scanner != null) scanner.stopScan(found); } catch (Exception ignored) { }
        scanner = null;
    }

    private void close() {
        try { if (gatt != null) { gatt.disconnect(); gatt.close(); } } catch (Exception ignored) { }
        gatt = null;
    }

    private final ScanCallback found = new ScanCallback() {
        @Override public void onScanResult(int type, ScanResult r) {
            main.post(() -> {
                if (scanner == null || gatt != null || !wanted) return;
                stopScan();
                BluetoothDevice d = r.getDevice();
                String name = r.getScanRecord() != null ? r.getScanRecord().getDeviceName() : null;
                connect(d, name == null ? "Heart rate strap" : name);
            });
        }
        @Override public void onScanFailed(int code) { main.post(() -> { stopScan(); out.state("none", ""); }); }
    };

    private void connect(BluetoothDevice d, final String name) {
        out.state("connect", name);
        try {
            gatt = d.connectGatt(ctx, false, new BluetoothGattCallback() {
                @Override public void onConnectionStateChange(BluetoothGatt g, int status, int state) {
                    if (state == BluetoothProfile.STATE_CONNECTED) { g.discoverServices(); return; }
                    if (state == BluetoothProfile.STATE_DISCONNECTED) main.post(() -> {
                        if (g != gatt) return;
                        close();
                        if (wanted) main.postDelayed(HeartRate.this::scan, 1500);
                    });
                }
                @Override public void onServicesDiscovered(BluetoothGatt g, int status) {
                    if (g.getService(SERVICE) == null) return;
                    BluetoothGattCharacteristic c = g.getService(SERVICE).getCharacteristic(MEASURE);
                    if (c == null) return;
                    g.setCharacteristicNotification(c, true);
                    BluetoothGattDescriptor desc = c.getDescriptor(CCC);
                    if (desc != null) { desc.setValue(BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE); g.writeDescriptor(desc); }
                    out.state("on", name);
                }
                @Override public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic c) {
                    byte[] v = c.getValue();
                    if (v == null || v.length < 2) return;
                    int bpm = (v[0] & 1) == 0 ? v[1] & 0xff : v.length > 2 ? (v[1] & 0xff) | ((v[2] & 0xff) << 8) : 0;
                    if (bpm > 0) out.bpm(bpm);
                }
            }, BluetoothDevice.TRANSPORT_LE);
        } catch (Exception e) { gatt = null; out.state("none", ""); }
    }
}
