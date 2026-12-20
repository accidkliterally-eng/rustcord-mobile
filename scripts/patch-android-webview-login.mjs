import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const androidMain = path.join(root, "src-tauri/gen/android/app/src/main");
const pkgDir = path.join(androidMain, "java/com/rustcord/mobile");
const overlayActivity = path.join(
  root,
  "scripts/android-overlay/DiscordLoginActivity.kt"
);
const targetActivity = path.join(pkgDir, "DiscordLoginActivity.kt");
const mainActivityPath = path.join(pkgDir, "MainActivity.kt");
const manifestPath = path.join(androidMain, "AndroidManifest.xml");

// 1. Copy DiscordLoginActivity.kt
fs.mkdirSync(pkgDir, { recursive: true });
fs.copyFileSync(overlayActivity, targetActivity);
console.log("Copied DiscordLoginActivity.kt");

// 2. Patch AndroidManifest.xml (idempotent)
let manifest = fs.readFileSync(manifestPath, "utf8");
if (!manifest.includes("DiscordLoginActivity")) {
  const activityEntry = `
        <activity
            android:name=".DiscordLoginActivity"
            android:exported="false"
            android:configChanges="orientation|keyboardHidden|keyboard|screenSize|locale|smallestScreenSize|screenLayout|uiMode"
            android:windowSoftInputMode="adjustResize"
            android:theme="@style/Theme.AppCompat.NoActionBar" />
`;
  if (!manifest.includes("</application>")) {
    throw new Error("Could not find </application> in AndroidManifest.xml");
  }
  manifest = manifest.replace(
    "</application>",
    `${activityEntry}    </application>`
  );
  fs.writeFileSync(manifestPath, manifest, "utf8");
  console.log("Registered DiscordLoginActivity in AndroidManifest.xml");
} else {
  console.log("DiscordLoginActivity already registered in AndroidManifest.xml");
}

// 3. Patch MainActivity.kt (preserve generated package & TauriActivity superclass)
let mainKt = fs.readFileSync(mainActivityPath, "utf8");
if (!mainKt.includes("VeloCordNative")) {
  const importsToAdd = [
    "import android.app.Activity",
    "import android.content.Context",
    "import android.content.Intent",
    "import android.webkit.JavascriptInterface",
    "import android.webkit.WebView",
    "import androidx.activity.result.contract.ActivityResultContracts",
    "import org.json.JSONObject",
  ];

  // Insert imports right after the package statement
  mainKt = mainKt.replace(
    /^(package\s+[^\r\n]+\r?\n)/,
    `$1\n${importsToAdd.join("\n")}\n`
  );

  // Inject bridge properties & onWebViewCreate inside MainActivity class body
  const bridgeBody = `
    private var velocordWebView: WebView? = null

    private fun sessionPrefs() =
        getSharedPreferences("velocord_session", Context.MODE_PRIVATE)

    private val discordLoginLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val wv = velocordWebView ?: return@registerForActivityResult
            if (result.resultCode == Activity.RESULT_OK) {
                val token = result.data?.getStringExtra(DiscordLoginActivity.EXTRA_TOKEN)
                if (!token.isNullOrBlank()) {
                    // Synchronously persist right away in Android SharedPreferences
                    val fallbackJson = JSONObject()
                        .put("token", token)
                        .put("isBot", false)
                        .toString()
                    sessionPrefs().edit().putString("session", fallbackJson).commit()

                    val quoted = JSONObject.quote(token)
                    wv.post {
                        wv.evaluateJavascript(
                            "window.__velocordOnNativeLogin && window.__velocordOnNativeLogin($quoted);",
                            null
                        )
                    }
                    return@registerForActivityResult
                }
            }
            wv.post {
                wv.evaluateJavascript(
                    "window.__velocordOnNativeLoginCancel && window.__velocordOnNativeLoginCancel();",
                    null
                )
            }
        }

    inner class VeloCordBridge {
        @JavascriptInterface
        fun isAvailable(): Boolean = true

        @JavascriptInterface
        fun openDiscordLogin() {
            runOnUiThread {
                val intent = Intent(this@MainActivity, DiscordLoginActivity::class.java)
                intent.putExtra(DiscordLoginActivity.EXTRA_CLEAR_SESSION, true)
                discordLoginLauncher.launch(intent)
            }
        }

        @JavascriptInterface
        fun saveSession(json: String): Boolean {
            return sessionPrefs().edit().putString("session", json).commit()
        }

        @JavascriptInterface
        fun loadSession(): String {
            return sessionPrefs().getString("session", "") ?: ""
        }

        @JavascriptInterface
        fun clearSession(): Boolean {
            return sessionPrefs().edit().remove("session").commit()
        }
    }

    override fun onWebViewCreate(webView: WebView) {
        super.onWebViewCreate(webView)
        velocordWebView = webView
        webView.addJavascriptInterface(VeloCordBridge(), "VeloCordNative")
    }
`;

  const classHeaderRegex = /class\s+MainActivity\s*:\s*TauriActivity\s*\(\s*\)\s*\{/;
  if (!classHeaderRegex.test(mainKt)) {
    throw new Error(
      `Unexpected MainActivity.kt format:\n${mainKt.slice(0, 400)}`
    );
  }
  mainKt = mainKt.replace(classHeaderRegex, (match) => `${match}\n${bridgeBody}`);
  fs.writeFileSync(mainActivityPath, mainKt, "utf8");
  console.log("Patched MainActivity.kt with VeloCordNative WebView bridge");
} else {
  console.log("MainActivity.kt already patched");
}
