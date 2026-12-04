import { createClient } from '@supabase/supabase-js';

const projectUrl = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const publicKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
const recoveryPending = new URLSearchParams(window.location.hash.slice(1)).get('type') === 'recovery';

export const isConfigured = Boolean(projectUrl && publicKey);
export const supabase = isConfigured ? createClient(projectUrl, publicKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    flowType: 'implicit',
    storageKey: 'aptivio-auth-session',
  },
}) : null;

function unwrap(result) {
  if (result.error) throw result.error;
  return result.data;
}

export const auth = {
  async signUp({ name, email, password }) {
    const result = unwrap(await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: name }, emailRedirectTo: location.origin },
    }));
    return { user: result.user, access_token: result.session?.access_token || null };
  },
  async signIn({ email, password }) {
    const result = unwrap(await supabase.auth.signInWithPassword({ email, password }));
    return result.user;
  },
  async signOut() {
    unwrap(await supabase.auth.signOut());
  },
  async sendPasswordReset(email) {
    unwrap(await supabase.auth.resetPasswordForEmail(email, { redirectTo: location.origin }));
  },
  async user() {
    return unwrap(await supabase.auth.getUser()).user;
  },
  async hashPassword(password) {
    unwrap(await supabase.auth.updateUser({ password }));
  },
};

export async function rpc(name, parameters) {
  return unwrap(await supabase.rpc(name, parameters));
}

export async function uploadVideo(classId, lessonId, file) {
  const cleanName = file.name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(-100) || 'lesson-video';
  const path = `${classId}/${lessonId}/${cleanName}`;
  unwrap(await supabase.storage.from('aptivio-videos').upload(path, file, {
    contentType: file.type,
    upsert: false,
  }));
  return path;
}

export async function signedVideoUrl(path) {
  const data = unwrap(await supabase.storage.from('aptivio-videos').createSignedUrl(path, 3600));
  return data.signedUrl;
}

export async function deleteVideo(path) {
  unwrap(await supabase.storage.from('aptivio-videos').remove([path]));
}

export async function currentSession() {
  const data = unwrap(await supabase.auth.getSession());
  return data.session ? { ...data.session, recovery: recoveryPending } : null;
}
