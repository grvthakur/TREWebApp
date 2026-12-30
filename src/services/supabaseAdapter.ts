// Optional Cloud Sync Adapter (Supabase) — core app works 100% locally without login or credentials.
export interface CloudSyncStatus {
  configured: boolean;
  mode: 'local-only' | 'cloud-ready';
  message: string;
}

export function getCloudSyncStatus(): CloudSyncStatus {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (url && anon) {
    return {
      configured: true,
      mode: 'cloud-ready',
      message: 'Supabase environment variables detected. Cloud sync adapter ready.',
    };
  }
  return {
    configured: false,
    mode: 'local-only',
    message: 'Running in Guest / Local-Only Mode. All progress is safely persisted in IndexedDB on this device. Add Supabase keys in .env to enable optional cross-device sync.',
  };
}
