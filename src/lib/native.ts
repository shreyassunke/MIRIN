import { Capacitor } from "@capacitor/core";

/** True inside the Capacitor iOS (or Android) shell, false in a browser. */
export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}

/** OAuth must return to the app, not to a browser tab that cannot see the shell. */
export function authRedirectUrl(): string {
  if (isNativeApp()) return "mirin://auth/callback";
  return `${window.location.origin}/auth`;
}

/** Third-party pages open in the system browser. In-app routes stay in the webview. */
export async function openExternal(url: string): Promise<void> {
  if (isNativeApp()) {
    const { Browser } = await import("@capacitor/browser");
    await Browser.open({ url });
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

export async function bootNativeShell(): Promise<void> {
  if (!isNativeApp()) return;
  const { StatusBar, Style } = await import("@capacitor/status-bar");
  const { SplashScreen } = await import("@capacitor/splash-screen");
  await StatusBar.setOverlaysWebView({ overlay: true });
  const light = document.documentElement.dataset.mode === "light";
  await StatusBar.setStyle({ style: light ? Style.Light : Style.Dark });
  await StatusBar.setBackgroundColor({
    color: light ? "#f3f2ef" : "#0a0a0a",
  });
  await SplashScreen.hide();
}

export type HapticKind = "tick" | "confirm" | "notice" | "record";

const WEB_PULSE: Record<HapticKind, number | number[]> = {
  tick: 8,
  confirm: 12,
  notice: 20,
  record: [10, 30, 16],
};

let hapticsModule: Promise<typeof import("@capacitor/haptics")> | null = null;

function reducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function vibrateWeb(kind: HapticKind) {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") {
    return;
  }
  try {
    navigator.vibrate(WEB_PULSE[kind]);
  } catch {
    /* Vibration throws when the document is not allowed to vibrate. */
  }
}

/**
 * The four named haptics. On the phone they use the system engine.
 * A browser falls back to a short vibration. Reduced motion stays silent.
 */
export async function haptic(kind: HapticKind): Promise<void> {
  if (reducedMotion()) return;
  if (isNativeApp()) {
    try {
      hapticsModule ??= import("@capacitor/haptics");
      const { Haptics, ImpactStyle, NotificationType } = await hapticsModule;
      if (kind === "tick") {
        // selectionChanged is silent until a selection has started.
        await Haptics.selectionStart();
        await Haptics.selectionChanged();
        return;
      }
      if (kind === "confirm") {
        await Haptics.impact({ style: ImpactStyle.Light });
        return;
      }
      if (kind === "notice") {
        await Haptics.notification({ type: NotificationType.Warning });
        return;
      }
      await Haptics.notification({ type: NotificationType.Success });
      return;
    } catch {
      /* The plugin can fail open. The vibration below still marks the event. */
    }
  }
  vibrateWeb(kind);
}

/** Light tap when a set is saved. Tabs do not call this. */
export function confirmSetHaptic(): Promise<void> {
  return haptic("confirm");
}
