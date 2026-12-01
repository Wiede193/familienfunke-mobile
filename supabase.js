import 'react-native-url-polyfill/auto';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';
const stagingOnly = process.env.EXPO_PUBLIC_FF_STAGING_ONLY === '1';
const stagingAllowed = !stagingOnly || url.replace(/\/$/, '') === 'https://trzficaeaczqpizgydbz.supabase.co';
export const configured = stagingAllowed && /^https:\/\/[^/]+\.supabase\.co\/?$/.test(url) && key.startsWith('sb_publishable_');

export const supabase = configured
  ? createClient(url, key, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;

if (supabase) {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

export function assertResult({ error }) {
  if (error) throw error;
}
export const errorMessage = (error) => error?.message || String(error || 'Unbekannter Fehler');
