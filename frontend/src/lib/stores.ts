import { writable } from 'svelte/store';

export const isAuthenticated = writable(false);
export const currentUser = writable<any>(null);
export const currentPollen = writable<any[]>([]);
export const pushEnabled = writable(false);
export const darkMode = writable(false);
