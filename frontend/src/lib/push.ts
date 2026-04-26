import { savePushSubscription, deletePushSubscription } from './api';
import { pushEnabled } from './stores';

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY || '';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  try {
    const registration = await navigator.serviceWorker.register('/service-worker.js');
    // Check existing push subscription
    const sub = await registration.pushManager.getSubscription();
    pushEnabled.set(!!sub);
    return registration;
  } catch (e) {
    console.error('SW registration failed:', e);
    return null;
  }
}

export async function subscribeToPush(): Promise<boolean> {
  if (!VAPID_PUBLIC_KEY) {
    throw new Error('Push notifikácie nie sú nakonfigurované na tomto serveri');
  }

  if (!('Notification' in window)) {
    throw new Error('Váš prehliadač nepodporuje push notifikácie');
  }

  if (!('serviceWorker' in navigator)) {
    throw new Error('Váš prehliadač nepodporuje service workers');
  }

  if (Notification.permission === 'denied') {
    throw new Error('Push notifikácie boli zamietnuté. Povoľ ich v nastaveniach prehliadača a skús znovu.');
  }

  if (Notification.permission === 'default') {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      throw new Error('Push notifikácie neboli povolené');
    }
  }

  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
  });

  await savePushSubscription(subscription);
  pushEnabled.set(true);
  return true;
}

export async function unsubscribeFromPush(): Promise<boolean> {
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      await subscription.unsubscribe();
    }
    await deletePushSubscription();
    pushEnabled.set(false);
    return true;
  } catch (e) {
    console.error('Push unsubscribe failed:', e);
    return false;
  }
}
