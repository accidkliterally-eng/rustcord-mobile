import { useEffect } from "react";
import { Loader2, MessageSquare } from "lucide-react";
import { useAuthStore } from "./store/useAuthStore";
import { useSettingsStore } from "./store/useSettingsStore";
import {
  attachGatewayListeners,
  detachGatewayListeners,
} from "./lib/gatewayEvents";
import { LoginScreen } from "./components/auth/LoginScreen";
import { MobileShell } from "./components/layout/MobileShell";

export function App() {
  const { user, initializing, restoreSession } = useAuthStore();
  const loadPreferences = useSettingsStore((s) => s.loadPreferences);

  useEffect(() => {
    let mounted = true;
    (async () => {
      await loadPreferences();
      await attachGatewayListeners();
      if (mounted) {
        await restoreSession();
      }
    })();

    return () => {
      mounted = false;
      detachGatewayListeners();
    };
  }, [loadPreferences, restoreSession]);

  if (initializing) {
    return (
      <div className="h-full w-full bg-rail flex flex-col items-center justify-center gap-3 text-text-muted">
        <div className="w-12 h-12 rounded-2xl bg-accent flex items-center justify-center shadow-lg">
          <MessageSquare className="w-6 h-6 text-white" />
        </div>
        <div className="flex items-center gap-2 text-xs">
          <Loader2 className="w-4 h-4 animate-spin text-accent" />
          <span>Starting VeloCord...</span>
        </div>
      </div>
    );
  }

  return user ? <MobileShell /> : <LoginScreen />;
}

export default App;
