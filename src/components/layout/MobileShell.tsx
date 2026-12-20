import { useEffect, useState } from "react";
import { motion, useMotionValue, animate, type PanInfo } from "framer-motion";
import { ServerRail } from "./ServerRail";
import { ChannelSidebar } from "./ChannelSidebar";
import { MemberDrawer } from "./MemberDrawer";
import { BottomNav } from "./BottomNav";
import { ChatView } from "../chat/ChatView";
import { SettingsModal } from "../settings/SettingsModal";
import { useGuildStore } from "../../store/useGuildStore";
import { useSettingsStore } from "../../store/useSettingsStore";

export function MobileShell() {
  const { activeGuildId, selectGuild, guilds, loadGuilds, loadDmChannels } =
    useGuildStore();
  const reducedMotion = useSettingsStore((s) => s.reducedMotion);

  // Immediately load guilds and DMs on shell mount instead of waiting only on Gateway READY.
  useEffect(() => {
    loadGuilds();
    loadDmChannels();
  }, [loadGuilds, loadDmChannels]);

  const [navOpen, setNavOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const getDrawerWidth = () =>
    typeof window !== "undefined" ? Math.round(window.innerWidth * 0.84) : 340;

  const [drawerWidth, setDrawerWidth] = useState(getDrawerWidth);
  const x = useMotionValue(getDrawerWidth());

  useEffect(() => {
    const onResize = () => {
      const w = getDrawerWidth();
      setDrawerWidth(w);
      if (navOpen) x.set(w);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [navOpen, x]);

  const snapTo = (open: boolean) => {
    setNavOpen(open);
    const target = open ? drawerWidth : 0;
    if (reducedMotion) {
      x.set(target);
      return;
    }
    animate(x, target, {
      type: "spring",
      stiffness: 380,
      damping: 36,
      mass: 0.9,
    });
  };

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const offset = info.offset.x;
    const velocity = info.velocity.x;
    if (!navOpen) {
      // Swipe right to open left navigation pane; swipe left to open right member drawer
      if (offset > drawerWidth * 0.25 || velocity > 450) {
        snapTo(true);
      } else if (offset < -70 || velocity < -500) {
        snapTo(false);
        setRightOpen(true);
      } else {
        snapTo(false);
      }
    } else {
      if (offset < -drawerWidth * 0.22 || velocity < -450) {
        snapTo(false);
      } else {
        snapTo(true);
      }
    }
  };

  const activeBottomTab = settingsOpen
    ? "settings"
    : activeGuildId === "DM"
    ? "dms"
    : "servers";

  return (
    <div className="relative h-full w-full overflow-hidden bg-rail">
      {/* Left Navigation Pane (84% viewport width) */}
      <div
        className="absolute inset-y-0 left-0 flex flex-col bg-sidebar z-10"
        style={{ width: drawerWidth }}
      >
        <div className="flex flex-1 min-h-0">
          <ServerRail />
          <ChannelSidebar
            onSelectChannel={() => snapTo(false)}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        </div>
        <BottomNav
          activeTab={activeBottomTab}
          onServers={() => {
            if (activeGuildId === "DM" && guilds.length > 0) {
              selectGuild(guilds[0].id);
            }
            setNavOpen(true);
          }}
          onDms={() => {
            selectGuild("DM");
            setNavOpen(true);
          }}
          onSearch={() => setNavOpen(true)}
          onSettings={() => setSettingsOpen(true)}
        />
      </div>

      {/* Center Chat Layer (100% viewport width, slides smoothly over Left Layer) */}
      <motion.main
        style={{ x }}
        drag="x"
        dragConstraints={{ left: 0, right: drawerWidth }}
        dragElastic={0.08}
        dragDirectionLock
        dragMomentum={false}
        onDragEnd={handleDragEnd}
        className="relative h-full w-full bg-canvas z-20 rounded-l-[22px] overflow-hidden shadow-[-10px_0_32px_rgba(0,0,0,0.6)] flex flex-col touch-pan-y"
      >
        {navOpen && (
          <button
            type="button"
            aria-label="Return to chat"
            onClick={() => snapTo(false)}
            className="absolute inset-0 z-30 bg-black/20 cursor-pointer"
          />
        )}
        <ChatView
          onOpenLeftDrawer={() => snapTo(!navOpen)}
          onOpenRightDrawer={() => setRightOpen(true)}
        />
      </motion.main>

      {/* Right Member / Channel Info & Pins Drawer */}
      <MemberDrawer open={rightOpen} onClose={() => setRightOpen(false)} />

      {/* Full-Screen Settings Modal */}
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
