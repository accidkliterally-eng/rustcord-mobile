import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  ShieldCheck,
  Loader2,
  AlertTriangle,
  Bot,
  MessageSquare,
  Globe,
} from "lucide-react";
import { useAuthStore } from "../../store/useAuthStore";

type Tab = "token" | "credentials";

export function LoginScreen() {
  const {
    loading,
    error,
    mfaTicket,
    captchaMessage,
    loginWithToken,
    loginWithCredentials,
    submitMfa,
    clearError,
    resetMfa,
  } = useAuthStore();

  const [tab, setTab] = useState<Tab>("token");
  const [token, setToken] = useState("");
  const [isBot, setIsBot] = useState(false);
  const [remember, setRemember] = useState(true);
  const [showSecret, setShowSecret] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [nativeLoginOpen, setNativeLoginOpen] = useState(false);

  const hasNativeDiscordLogin =
    typeof window !== "undefined" &&
    typeof window.VeloCordNative?.openDiscordLogin === "function";

  useEffect(() => {
    window.__velocordOnNativeLogin = async (capturedToken: string) => {
      setNativeLoginOpen(false);
      await loginWithToken(capturedToken, false, remember);
    };
    window.__velocordOnNativeLoginCancel = () => {
      setNativeLoginOpen(false);
    };
    return () => {
      delete window.__velocordOnNativeLogin;
      delete window.__velocordOnNativeLoginCancel;
    };
  }, [loginWithToken, remember]);

  const handleOpenNativeLogin = () => {
    clearError();
    setNativeLoginOpen(true);
    window.VeloCordNative?.openDiscordLogin?.();
  };

  const handleTokenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await loginWithToken(token, isBot, remember);
  };

  const handleCredsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await loginWithCredentials(email, password);
  };

  const handleMfaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitMfa(mfaCode, remember);
  };

  return (
    <div className="h-full w-full bg-rail flex flex-col items-center justify-center px-5 safe-top safe-bottom overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-sm bg-canvas border border-border-subtle rounded-2xl p-6 shadow-2xl"
      >
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-accent flex items-center justify-center shadow-lg shadow-indigo-950/50 mb-3">
            <MessageSquare className="w-7 h-7 text-white" strokeWidth={2.2} />
          </div>
          <h1 className="text-xl font-bold text-text-primary tracking-tight">
            VeloCord
          </h1>
          <p className="text-xs text-text-muted mt-1">
            Fast, native-feel Discord mobile client
          </p>
        </div>

        {/* Primary In-App Official Discord Login (handles CAPTCHA & 2FA natively) */}
        {!mfaTicket && hasNativeDiscordLogin && (
          <div className="mb-5">
            <button
              type="button"
              onClick={handleOpenNativeLogin}
              disabled={loading || nativeLoginOpen}
              className="w-full py-3 rounded-xl bg-accent hover:bg-accent-hover disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-lg shadow-indigo-950/40 transition-colors"
            >
              {nativeLoginOpen ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Globe className="w-4 h-4" />
              )}
              {nativeLoginOpen
                ? "Waiting for Discord sign-in..."
                : "Sign in with Discord (In-App)"}
            </button>
            <p className="text-[11px] text-text-muted text-center mt-2">
              Opens discord.com inside VeloCord so you can complete CAPTCHA &amp;
              2FA directly.
            </p>
            <div className="flex items-center gap-2 mt-4">
              <div className="h-px flex-1 bg-border-subtle" />
              <span className="text-[10px] uppercase tracking-wider text-text-muted">
                or use manual login
              </span>
              <div className="h-px flex-1 bg-border-subtle" />
            </div>
          </div>
        )}

        {/* Tab Switcher */}
        {!mfaTicket && (
          <div className="grid grid-cols-2 bg-sidebar p-1 rounded-xl border border-border-subtle mb-5">
            <button
              type="button"
              onClick={() => {
                setTab("token");
                clearError();
              }}
              className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg transition-colors ${
                tab === "token"
                  ? "bg-elevated text-text-primary shadow-sm"
                  : "text-text-muted hover:text-text-primary"
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              Token Login
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("credentials");
                clearError();
              }}
              className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg transition-colors ${
                tab === "credentials"
                  ? "bg-elevated text-text-primary shadow-sm"
                  : "text-text-muted hover:text-text-primary"
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              Email Login
            </button>
          </div>
        )}

        {/* Error / Captcha Banners */}
        <AnimatePresence mode="wait">
          {captchaMessage && (
            <motion.div
              key="captcha"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="mb-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex flex-col gap-2"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{captchaMessage}</span>
              </div>
              {hasNativeDiscordLogin ? (
                <button
                  type="button"
                  onClick={handleOpenNativeLogin}
                  className="self-start text-xs font-semibold text-amber-200 underline"
                >
                  Complete CAPTCHA on discord.com →
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setTab("token");
                    clearError();
                  }}
                  className="self-start text-xs font-semibold text-amber-200 underline"
                >
                  Switch to Token Login →
                </button>
              )}
            </motion.div>
          )}

          {error && (
            <motion.div
              key="error"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="break-words">{error}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* MFA Step */}
        {mfaTicket ? (
          <form onSubmit={handleMfaSubmit} className="space-y-4">
            <div className="flex items-center gap-2 text-accent text-xs font-semibold">
              <ShieldCheck className="w-4 h-4" />
              Two-Factor Authentication Required
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-text-muted mb-1.5">
                6-digit Authenticator Code
              </label>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                placeholder="123456"
                className="w-full px-3.5 py-2.5 rounded-xl bg-sidebar border border-border-subtle text-text-primary text-sm tracking-widest text-center focus:outline-none focus:border-accent"
                required
              />
            </div>
            <button
              type="submit"
              disabled={loading || !mfaCode.trim()}
              className="w-full py-2.5 rounded-xl bg-accent hover:bg-accent-hover disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Verify & Sign In
            </button>
            <button
              type="button"
              onClick={resetMfa}
              className="w-full py-1.5 text-xs text-text-muted hover:text-text-primary"
            >
              Back to login
            </button>
          </form>
        ) : tab === "token" ? (
          <form onSubmit={handleTokenSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-text-muted mb-1.5">
                Discord {isBot ? "Bot" : "User"} Token
              </label>
              <div className="relative">
                <input
                  type={showSecret ? "text" : "password"}
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Paste your Discord token"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-sidebar border border-border-subtle text-text-primary text-sm focus:outline-none focus:border-accent"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowSecret((s) => !s)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary p-1"
                  aria-label={showSecret ? "Hide token" : "Show token"}
                >
                  {showSecret ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <label className="flex items-center justify-between text-xs text-text-muted cursor-pointer">
                <span className="flex items-center gap-2">
                  <Bot className="w-3.5 h-3.5" />
                  Sign in as Bot Token
                </span>
                <input
                  type="checkbox"
                  checked={isBot}
                  onChange={(e) => setIsBot(e.target.checked)}
                  className="w-4 h-4 accent-[#5865F2] rounded"
                />
              </label>

              <label className="flex items-center justify-between text-xs text-text-muted cursor-pointer">
                <span>Keep me signed in</span>
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="w-4 h-4 accent-[#5865F2] rounded"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={loading || !token.trim()}
              className="w-full py-2.5 rounded-xl bg-accent hover:bg-accent-hover disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Connect to Discord
            </button>
          </form>
        ) : (
          <form onSubmit={handleCredsSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-text-muted mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoCapitalize="none"
                autoCorrect="off"
                className="w-full px-3.5 py-2.5 rounded-xl bg-sidebar border border-border-subtle text-text-primary text-sm focus:outline-none focus:border-accent"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-text-muted mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showSecret ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-sidebar border border-border-subtle text-text-primary text-sm focus:outline-none focus:border-accent"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowSecret((s) => !s)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary p-1"
                  aria-label={showSecret ? "Hide password" : "Show password"}
                >
                  {showSecret ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !email.trim() || !password}
              className="w-full py-2.5 rounded-xl bg-accent hover:bg-accent-hover disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Sign In
            </button>
            <p className="text-[11px] text-text-muted text-center leading-relaxed">
              {hasNativeDiscordLogin
                ? "If Discord asks for a CAPTCHA, tap Sign in with Discord (In-App) above to complete it yourself."
                : "Discord may require a CAPTCHA for email logins. Token Login works without interruption."}
            </p>
          </form>
        )}
      </motion.div>
    </div>
  );
}
