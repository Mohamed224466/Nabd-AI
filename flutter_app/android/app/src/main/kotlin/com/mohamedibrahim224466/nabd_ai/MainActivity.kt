package com.mohamedibrahim224466.nabd_ai

import android.database.sqlite.SQLiteDatabase
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    companion object {
        private const val MIGRATION_CHANNEL = "com.mohamedibrahim224466.MedReminder/legacy_migration"
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        } else {
            @Suppress("DEPRECATION")
            window.addFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                    WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
            )
        }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, MIGRATION_CHANNEL)
            .setMethodCallHandler { call, result ->
                if (call.method == "readLegacyStorage") {
                    result.success(readLegacyRkStorage())
                } else {
                    result.notImplemented()
                }
            }
    }

    private fun readLegacyRkStorage(): Map<String, String> {
        val data = HashMap<String, String>()
        val dbFile = applicationContext.getDatabasePath("RKStorage")
        if (dbFile == null || !dbFile.exists()) {
            return data
        }
        var db: SQLiteDatabase? = null
        try {
            db = SQLiteDatabase.openDatabase(dbFile.path, null, SQLiteDatabase.OPEN_READONLY)
            val cursor = db.rawQuery("SELECT key, value FROM catalystLocalStorage", null)
            cursor.use { c ->
                val keyIdx = c.getColumnIndex("key")
                val valIdx = c.getColumnIndex("value")
                if (keyIdx >= 0 && valIdx >= 0) {
                    while (c.moveToNext()) {
                        val k = c.getString(keyIdx)
                        val v = c.getString(valIdx)
                        if (k != null && v != null) {
                            data[k] = v
                        }
                    }
                }
            }
        } catch (_: Exception) {
            // Safely ignore if legacy DB is absent or unreadable
        } finally {
            try {
                db?.close()
            } catch (_: Exception) {}
        }
        return data
    }
}
