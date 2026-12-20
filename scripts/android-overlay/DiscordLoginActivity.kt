package com.rustcord.mobile

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebStorage
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import org.json.JSONTokener

/**
 * Visible native WebView activity presenting Discord's official login page
 * (https://discord.com/login) so the user can manually complete authentication,
 * any hCaptcha/anti-bot challenge, and 2FA directly with Discord.
 */
class DiscordLoginActivity : AppCompatActivity() {

    companion object {
        const val EXTRA_TOKEN = "discord_token"
        const val EXTRA_CLEAR_SESSION = "clear_session"
        private const val LOGIN_URL = "https://discord.com/login"
        private const val POLL_INTERVAL_MS = 1200L
    }

    private lateinit var webView: WebView
    private lateinit var progressBar: ProgressBar
    private val handler = Handler(Looper.getMainLooper())
    private var finished = false

    private val tokenPollRunnable = object : Runnable {
        override fun run() {
            if (finished || isFinishing || isDestroyed) return
            val currentUrl = webView.url ?: ""
            if (isDiscordOrigin(currentUrl) && !currentUrl.contains("/login")) {
                extractSessionToken()
            }
            if (!finished) {
                handler.postDelayed(this, POLL_INTERVAL_MS)
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        window.statusBarColor = Color.parseColor("#0E0E10")
        window.navigationBarColor = Color.parseColor("#0E0E10")

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#0E0E10"))
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }

        // Top Header Bar
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(Color.parseColor("#141417"))
            setPadding(dp(16), dp(10), dp(12), dp(10))
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            )
        }

        val titleStack = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }

        val titleText = TextView(this).apply {
            text = "Sign in to Discord"
            setTextColor(Color.parseColor("#F2F3F5"))
            textSize = 16f
            typeface = Typeface.DEFAULT_BOLD
        }

        val subtitleText = TextView(this).apply {
            text = "Complete login, CAPTCHA, or 2FA directly on discord.com"
            setTextColor(Color.parseColor("#949BA4"))
            textSize = 11f
        }

        titleStack.addView(titleText)
        titleStack.addView(subtitleText)

        val closeBtnBg = GradientDrawable().apply {
            setColor(Color.parseColor("#232329"))
            cornerRadius = dp(10).toFloat()
            setStroke(dp(1), Color.parseColor("#2E2E36"))
        }

        val closeBtn = Button(this).apply {
            text = "Close"
            isAllCaps = false
            setTextColor(Color.parseColor("#F2F3F5"))
            textSize = 13f
            background = closeBtnBg
            setPadding(dp(14), dp(6), dp(14), dp(6))
            minHeight = 0
            minimumHeight = 0
            minWidth = 0
            minimumWidth = 0
            setOnClickListener {
                setResult(Activity.RESULT_CANCELED)
                finish()
            }
        }

        header.addView(titleStack)
        header.addView(closeBtn)

        // Thin Blurple Progress Bar
        progressBar = ProgressBar(
            this,
            null,
            android.R.attr.progressBarStyleHorizontal
        ).apply {
            max = 100
            progress = 0
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                dp(3)
            )
            progressDrawable?.setTint(Color.parseColor("#5865F2"))
            visibility = View.VISIBLE
        }

        // Visible WebView for Official Discord Login
        webView = WebView(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                0,
                1f
            )
            setBackgroundColor(Color.parseColor("#1A1A1E"))
        }

        root.addView(header)
        root.addView(progressBar)
        root.addView(webView)
        setContentView(root)

        val shouldClear = intent.getBooleanExtra(EXTRA_CLEAR_SESSION, true)
        val cookieManager = CookieManager.getInstance()
        cookieManager.setAcceptCookie(true)
        cookieManager.setAcceptThirdPartyCookies(webView, true)

        if (shouldClear) {
            cookieManager.removeAllCookies(null)
            cookieManager.flush()
            WebStorage.getInstance().deleteAllData()
            webView.clearCache(false)
            webView.clearHistory()
        }

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            allowFileAccess = false
            allowContentAccess = false
            setSupportMultipleWindows(false)
            javaScriptCanOpenWindowsAutomatically = false
            loadWithOverviewMode = true
            useWideViewPort = true
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                progressBar.progress = newProgress
                progressBar.visibility = if (newProgress >= 100) View.GONE else View.VISIBLE
            }
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val uri = request?.url ?: return false
                val scheme = uri.scheme?.lowercase() ?: ""
                return scheme != "https" && scheme != "http"
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                val safeUrl = url ?: ""
                if (isDiscordOrigin(safeUrl) && !safeUrl.contains("/login")) {
                    extractSessionToken()
                }
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    setResult(Activity.RESULT_CANCELED)
                    finish()
                }
            }
        })

        webView.loadUrl(LOGIN_URL)
        handler.postDelayed(tokenPollRunnable, POLL_INTERVAL_MS)
    }

    private fun isDiscordOrigin(url: String): Boolean {
        return try {
            val host = Uri.parse(url).host?.lowercase() ?: return false
            host == "discord.com" || host == "ptb.discord.com" || host == "canary.discord.com"
        } catch (_: Exception) {
            false
        }
    }

    private fun extractSessionToken() {
        if (finished) return
        val script = """
            (function() {
              try {
                var f = document.createElement('iframe');
                f.style.display = 'none';
                document.body.appendChild(f);
                var val = f.contentWindow.localStorage.getItem('token');
                f.remove();
                return val || '';
              } catch (e) {
                try {
                  return window.localStorage.getItem('token') || '';
                } catch (e2) {
                  return '';
                }
              }
            })();
        """.trimIndent()

        webView.evaluateJavascript(script) { rawResult ->
            if (finished || rawResult.isNullOrBlank() || rawResult == "null") return@evaluateJavascript
            val token = unwrapToken(rawResult)
            if (token.length > 30) {
                finished = true
                handler.removeCallbacks(tokenPollRunnable)
                val data = Intent().putExtra(EXTRA_TOKEN, token)
                setResult(Activity.RESULT_OK, data)
                finish()
            }
        }
    }

    private fun unwrapToken(raw: String): String {
        var value = raw.trim()
        repeat(2) {
            try {
                val parsed = JSONTokener(value).nextValue()
                if (parsed is String) {
                    value = parsed.trim()
                }
            } catch (_: Exception) {
                // ignore
            }
        }
        return value.trim('"').trim()
    }

    private fun dp(value: Int): Int {
        return (value * resources.displayMetrics.density).toInt()
    }

    override fun onDestroy() {
        finished = true
        handler.removeCallbacksAndMessages(null)
        webView.stopLoading()
        webView.destroy()
        super.onDestroy()
    }
}
