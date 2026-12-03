export function notificationsSupported() {
  return typeof window !== "undefined" && "Notification" in window;
}

export async function showDeviceNotification(title: string, body: string, url?: string) {
  if (!notificationsSupported() || Notification.permission !== "granted") return false;
  const options: NotificationOptions = { body, icon: "/pwa-192x192.png", badge: "/pwa-192x192.png", data: { url } };
  try {
    const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
    if (reg) {
      await reg.showNotification(title, options);
    } else {
      new Notification(title, options);
    }
    return true;
  } catch {
    return false;
  }
}
