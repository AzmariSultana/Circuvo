"use client";

import * as React from "react";
import { publicEnv } from "@/lib/env";
import {
  getPushConfig,
  subscribeWebPush,
  unsubscribeWebPush,
} from "@/lib/api/notifications";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export type PushPermissionState = NotificationPermission | "unsupported";

export interface UsePushNotificationsResult {
  isSupported: boolean;
  needsIosInstall: boolean;
  isConfigured: boolean;
  permission: PushPermissionState;
  isSubscribed: boolean;
  isChecking: boolean;
  isBusy: boolean;
  errorCode: "NOT_SUPPORTED" | "NOT_CONFIGURED" | "PERMISSION_DENIED" | "FAILED" | null;
  enable: () => Promise<boolean>;
  disable: () => Promise<boolean>;
}

export function usePushNotifications(): UsePushNotificationsResult {
  const [isSupported, setIsSupported] = React.useState(false);
  const [needsIosInstall, setNeedsIosInstall] = React.useState(false);
  const [publicKey, setPublicKey] = React.useState<string>(() =>
    publicEnv.NEXT_PUBLIC_VAPID_PUBLIC_KEY.trim(),
  );
  const [isConfigured, setIsConfigured] = React.useState(
    Boolean(publicEnv.NEXT_PUBLIC_VAPID_PUBLIC_KEY.trim()),
  );
  const [permission, setPermission] = React.useState<PushPermissionState>("unsupported");
  const [isSubscribed, setIsSubscribed] = React.useState(false);
  const [isChecking, setIsChecking] = React.useState(true);
  const [isBusy, setIsBusy] = React.useState(false);
  const [errorCode, setErrorCode] =
    React.useState<UsePushNotificationsResult["errorCode"]>(null);

  React.useEffect(() => {
    let cancelled = false;

    async function inspectState() {
      await Promise.resolve();
      if (cancelled) return;

      const ua = navigator.userAgent || "";
      const isIos =
        /iPad|iPhone|iPod/.test(ua) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      const isStandalone =
        window.matchMedia?.("(display-mode: standalone)")?.matches === true ||
        Boolean((navigator as { standalone?: boolean }).standalone);

      setNeedsIosInstall(isIos && !isStandalone);

      const supported =
        "serviceWorker" in navigator &&
        "PushManager" in window &&
        "Notification" in window;
      setIsSupported(supported);

      if (!supported) {
        setPermission("unsupported");
        setIsChecking(false);
        return;
      }

      setPermission(Notification.permission);

      try {
        if (!publicEnv.NEXT_PUBLIC_VAPID_PUBLIC_KEY.trim()) {
          const cfg = await getPushConfig().catch(() => ({ enabled: false, publicKey: null }));
          if (!cancelled) {
            setIsConfigured(Boolean(cfg.enabled && cfg.publicKey));
            if (cfg.publicKey) setPublicKey(cfg.publicKey);
          }
        }

        const registration = await navigator.serviceWorker.getRegistration("/");
        if (registration) {
          const existing = await registration.pushManager.getSubscription();
          if (!cancelled) {
            setIsSubscribed(Boolean(existing));
          }
        }
      } catch {
        // Non-fatal inspection error.
      } finally {
        if (!cancelled) {
          setIsChecking(false);
        }
      }
    }

    void inspectState();

    return () => {
      cancelled = true;
    };
  }, []);

  const enable = React.useCallback(async (): Promise<boolean> => {
    if (!isSupported) {
      setErrorCode("NOT_SUPPORTED");
      return false;
    }

    setIsBusy(true);
    setErrorCode(null);

    try {
      let activeKey = publicKey.trim();
      if (!activeKey) {
        const cfg = await getPushConfig();
        if (!cfg.enabled || !cfg.publicKey) {
          setIsConfigured(false);
          setErrorCode("NOT_CONFIGURED");
          return false;
        }
        activeKey = cfg.publicKey;
        setPublicKey(activeKey);
        setIsConfigured(true);
      }

      const nextPermission =
        Notification.permission === "granted"
          ? "granted"
          : await Notification.requestPermission();
      setPermission(nextPermission);

      if (nextPermission !== "granted") {
        setErrorCode("PERMISSION_DENIED");
        return false;
      }

      let registration = await navigator.serviceWorker.getRegistration("/");
      if (!registration) {
        registration = await navigator.serviceWorker.register("/sw.js", {
          scope: "/",
          updateViaCache: "none",
        });
      }
      await navigator.serviceWorker.ready;

      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(activeKey),
        });
      }

      const json = subscription.toJSON();
      const endpoint = json.endpoint;
      const p256dh = json.keys?.p256dh;
      const auth = json.keys?.auth;

      if (!endpoint || !p256dh || !auth) {
        setErrorCode("FAILED");
        return false;
      }

      await subscribeWebPush({ endpoint, keys: { p256dh, auth } });
      setIsSubscribed(true);
      return true;
    } catch {
      setErrorCode("FAILED");
      return false;
    } finally {
      setIsBusy(false);
    }
  }, [isSupported, publicKey]);

  const disable = React.useCallback(async (): Promise<boolean> => {
    setIsBusy(true);
    setErrorCode(null);

    try {
      const registration = await navigator.serviceWorker.getRegistration("/");
      const subscription = await registration?.pushManager.getSubscription();
      const endpoint = subscription?.endpoint;

      await unsubscribeWebPush(endpoint);
      if (subscription) {
        await subscription.unsubscribe();
      }
      setIsSubscribed(false);
      return true;
    } catch {
      setErrorCode("FAILED");
      return false;
    } finally {
      setIsBusy(false);
    }
  }, []);

  return {
    isSupported,
    needsIosInstall,
    isConfigured,
    permission,
    isSubscribed,
    isChecking,
    isBusy,
    errorCode,
    enable,
    disable,
  };
}
