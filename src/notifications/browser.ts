import { vapidPublicKey } from "../api/config.ts";
import { api } from "../api/index.ts";

export type BrowserNotificationPermission = NotificationPermission | "unsupported";

const PROMPTED_KEY = "notifications:prompted";

export function isBrowserNotificationSupported() {
  return typeof window !== "undefined" && "Notification" in window;
}

export function getBrowserNotificationPermission(): BrowserNotificationPermission {
  if (!isBrowserNotificationSupported()) return "unsupported";
  return Notification.permission;
}

export function hasPromptedBrowserNotification(): boolean {
  try {
    return localStorage.getItem(PROMPTED_KEY) === "1";
  } catch {
    return false;
  }
}

export function markBrowserNotificationPrompted() {
  try {
    localStorage.setItem(PROMPTED_KEY, "1");
  } catch {
    // 저장소를 쓸 수 없어도 무시한다.
  }
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replaceAll("-", "+").replaceAll("_", "/");
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let index = 0; index < raw.length; index += 1) {
    output[index] = raw.charCodeAt(index);
  }
  return output;
}

function arrayBufferToBase64(buffer: ArrayBuffer | null) {
  if (!buffer) return "";
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

async function ensureServiceWorker() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
  try {
    const existing = await navigator.serviceWorker.getRegistration("/sw.js");
    if (existing) return existing;
    return await navigator.serviceWorker.register("/sw.js");
  } catch {
    return null;
  }
}

export type EnableNotificationsResult = {
  permission: BrowserNotificationPermission;
  pushSubscribed: boolean;
  pushError?: string;
};

/**
 * 브라우저 알림 권한을 요청하고 서비스 워커를 등록한다.
 * VAPID 공개키가 설정돼 있으면 웹 푸시 구독도 서버에 함께 저장한다.
 */
export async function enableBrowserNotifications(): Promise<EnableNotificationsResult> {
  if (!isBrowserNotificationSupported()) {
    return { permission: "unsupported", pushSubscribed: false };
  }
  let permission: NotificationPermission = Notification.permission;
  if (permission !== "granted") {
    try {
      permission = await Notification.requestPermission();
    } catch {
      permission = Notification.permission;
    }
  }
  if (permission !== "granted") {
    return { permission, pushSubscribed: false };
  }

  const registration = await ensureServiceWorker();
  if (!vapidPublicKey || !registration || !("pushManager" in registration)) {
    return { permission, pushSubscribed: false };
  }

  try {
    const existing = await registration.pushManager.getSubscription();
    const subscription =
      existing ??
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      }));
    const p256dh = arrayBufferToBase64(subscription.getKey("p256dh"));
    const auth = arrayBufferToBase64(subscription.getKey("auth"));
    if (subscription.endpoint && p256dh && auth) {
      await api.savePushSubscription({ endpoint: subscription.endpoint, p256dh, auth });
      await api.saveNotificationSettings({ emailEnabled: true, pushEnabled: true, remindDays: [30, 7, 1] });
      return { permission, pushSubscribed: true };
    }
    return { permission, pushSubscribed: false };
  } catch (error) {
    return {
      permission,
      pushSubscribed: false,
      pushError: error instanceof Error ? error.message : "웹 푸시 구독을 저장하지 못했습니다.",
    };
  }
}

export async function showBrowserNotification(input: {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}): Promise<boolean> {
  if (!isBrowserNotificationSupported() || Notification.permission !== "granted") return false;
  const targetUrl = input.url ?? "/notifications";
  try {
    const registration = await ensureServiceWorker();
    if (registration && "showNotification" in registration) {
      await registration.showNotification(input.title, {
        body: input.body,
        tag: input.tag,
        data: { url: targetUrl },
      });
      return true;
    }
  } catch {
    // 서비스 워커 알림이 막힌 환경이면 일반 Notification으로 폴백한다.
  }

  try {
    const notice = new Notification(input.title, {
      body: input.body,
      tag: input.tag,
    });
    notice.onclick = () => {
      window.focus();
      if (targetUrl) window.location.assign(targetUrl);
      notice.close();
    };
    return true;
  } catch {
    return false;
  }
}
