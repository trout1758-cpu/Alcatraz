package com.alcatraz.tablet

// Alcatraz on an Android tablet (or Android TV box): the tablet is the big
// screen. The game runs in a full-screen WebView, served by GameServer, which
// also serves the phone page (/pad/) to phones on the same Wi-Fi and relays
// their messages, exactly like launcher/server.py on a computer.

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.content.res.AssetManager
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import java.io.FileNotFoundException
import java.io.IOException

class MainActivity : Activity() {

    private lateinit var web: WebView
    private var server: GameServer? = null
    private var wifiLock: WifiManager.WifiLock? = null
    private val main = Handler(Looper.getMainLooper())
    private var lastBack = 0L

    /** The game, bundled as the app's assets. */
    private class AssetFiles(private val assets: AssetManager) : GameServer.Files {
        override fun read(path: String): ByteArray? = try {
            assets.open(path).use { it.readBytes() }
        } catch (e: FileNotFoundException) {
            null
        } catch (e: IOException) {
            null
        }

        override fun isDir(path: String): Boolean = try {
            !assets.list(path.trimEnd('/')).isNullOrEmpty()
        } catch (e: IOException) {
            false
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        web = WebView(this)
        setContentView(web)
        applyFullscreen()
        web.setBackgroundColor(0xFF14161C.toInt())
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            loadWithOverviewMode = true
            useWideViewPort = true
        }
        web.webChromeClient = WebChromeClient()
        web.webViewClient = object : WebViewClient() {
            // the game stays in the app; any other link opens in the browser
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val url = request.url
                if (url.host == "localhost" || url.host == "127.0.0.1") return false
                startActivity(Intent(Intent.ACTION_VIEW, url))
                return true
            }
        }
        WebView.setWebContentsDebuggingEnabled(true)

        // keep Wi-Fi awake and quick while the game is open, so phones stay connected
        val wifi = applicationContext.getSystemService(WIFI_SERVICE) as WifiManager
        val mode = if (Build.VERSION.SDK_INT >= 29) WifiManager.WIFI_MODE_FULL_LOW_LATENCY else @Suppress("DEPRECATION") WifiManager.WIFI_MODE_FULL_HIGH_PERF
        wifiLock = wifi.createWifiLock(mode, "Alcatraz").apply { setReferenceCounted(false); acquire() }

        // start the server off the main thread, then load the game from it
        Thread {
            val s = GameServer(AssetFiles(assets), null, null)
            try {
                val port = s.start(8080, 8090)
                server = s
                main.post { web.loadUrl("http://localhost:$port/") }
            } catch (e: IOException) {
                main.post { Toast.makeText(this, "Couldn't start the game server: ${e.message}", Toast.LENGTH_LONG).show() }
            }
        }.start()
    }

    // ---- full screen, back button, lifecycle ----------------------------------------------
    private fun applyFullscreen() {
        if (Build.VERSION.SDK_INT >= 30) {
            window.insetsController?.let {
                it.hide(WindowInsets.Type.systemBars())
                it.systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            }
        } else {
            @Suppress("DEPRECATION")
            window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or View.SYSTEM_UI_FLAG_FULLSCREEN or
                View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or View.SYSTEM_UI_FLAG_LAYOUT_STABLE or
                View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
        }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) applyFullscreen()
    }

    // Leaving ends the game for everyone, so Back has to be pressed twice.
    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        val now = SystemClock.elapsedRealtime()
        if (now - lastBack < 2500) {
            finish()
        } else {
            lastBack = now
            Toast.makeText(this, "Press Back again to close Alcatraz", Toast.LENGTH_SHORT).show()
        }
    }

    override fun onPause() {
        super.onPause()
        web.onPause()
    }

    override fun onResume() {
        super.onResume()
        web.onResume()
        applyFullscreen()
    }

    override fun onDestroy() {
        server?.stop()
        wifiLock?.release()
        web.destroy()
        super.onDestroy()
    }
}
