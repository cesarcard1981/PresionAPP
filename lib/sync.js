import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_JS_VERSION, SUPABASE_URL } from './config.js';
import {
    countDirty,
    dropTombstones,
    markReadingClean,
    planProfile,
    planSync,
    profileToRow,
    readingToRow,
    safeStorage,
    withTimeout
} from './model.js';

const authStorage = {
    getItem: (key) => safeStorage.get(key),
    setItem: (key, value) => { safeStorage.set(key, value); },
    removeItem: (key) => { safeStorage.remove(key); }
};

function redirectTo() {
    return window.location.origin + window.location.pathname;
}

function cleanAuthParams() {
    const url = new URL(window.location.href);
    const keys = ['code', 'state', 'error', 'error_description', 'error_code'];
    let changed = false;
    for (const key of keys) {
        if (url.searchParams.has(key)) {
            url.searchParams.delete(key);
            changed = true;
        }
    }
    if (url.hash && (url.hash.includes('access_token') || url.hash.includes('error'))) {
        url.hash = '';
        changed = true;
    }
    if (changed) history.replaceState({}, '', url.pathname + url.search + url.hash);
}

export function readAuthErrorFromUrl() {
    const url = new URL(window.location.href);
    return url.searchParams.get('error_description') || url.searchParams.get('error') || '';
}

export function createSyncController({ getState, setState, getRev, onStatus }) {
    let supabase = null;
    let session = null;
    let syncing = false;
    let pending = false;
    let lastError = null;
    let cloudReady = false;

    function publish() {
        const state = getState();
        onStatus({
            session,
            syncing,
            lastError,
            online: navigator.onLine,
            dirty: countDirty(state.readings, state.profile),
            cloudReady
        });
    }

    async function client() {
        if (supabase) return supabase;
        const mod = await withTimeout(
            import(`https://esm.sh/@supabase/supabase-js@${SUPABASE_JS_VERSION}`),
            8000,
            'supabase-load-timeout'
        );
        supabase = mod.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
            auth: {
                storage: authStorage,
                persistSession: true,
                autoRefreshToken: true,
                detectSessionInUrl: true,
                flowType: 'pkce'
            }
        });
        cloudReady = true;
        return supabase;
    }

    async function writeReading(sb, userId, reading) {
        const payload = readingToRow(reading, userId);
        const { data: existing, error: findError } = await sb
            .from('readings')
            .select('id, updated_at')
            .eq('user_id', userId)
            .eq('client_id', reading.clientId)
            .maybeSingle();
        if (findError) throw findError;

        if (existing) {
            const { data, error } = await sb
                .from('readings')
                .update(payload)
                .eq('user_id', userId)
                .eq('client_id', reading.clientId)
                .select('updated_at')
                .single();
            if (error) throw error;
            return data?.updated_at || new Date().toISOString();
        }

        const { data, error } = await sb
            .from('readings')
            .insert(payload)
            .select('updated_at')
            .single();
        if (error?.code === '23505') {
            const retry = await sb
                .from('readings')
                .update(payload)
                .eq('user_id', userId)
                .eq('client_id', reading.clientId)
                .select('updated_at')
                .single();
            if (retry.error) throw retry.error;
            return retry.data?.updated_at || new Date().toISOString();
        }
        if (error) throw error;
        return data?.updated_at || new Date().toISOString();
    }

    async function doSync() {
        const sb = await client();
        const userId = session.user.id;
        const startRev = getRev();
        const snapshot = getState();

        const { data: remoteReadings, error: readingsError } = await sb
            .from('readings')
            .select('*')
            .eq('user_id', userId)
            .order('measured_at', { ascending: true });
        if (readingsError) throw readingsError;

        const { data: remoteProfile, error: profileError } = await sb
            .from('profiles')
            .select('*')
            .eq('id', userId)
            .maybeSingle();
        if (profileError) throw profileError;

        const readingPlan = planSync(snapshot.readings, remoteReadings || []);
        const profilePlan = planProfile(snapshot.profile, remoteProfile);

        let nextReadings = readingPlan.readings;
        let nextProfile = profilePlan.profile;
        const failures = [];

        for (const clientId of readingPlan.deletes) {
            const { error } = await sb.from('readings').delete().eq('user_id', userId).eq('client_id', clientId);
            if (error) failures.push(error.message);
            else nextReadings = dropTombstones(nextReadings, [clientId]);
        }

        for (const reading of readingPlan.upserts) {
            try {
                const updatedAt = await writeReading(sb, userId, reading);
                nextReadings = markReadingClean(nextReadings, reading.clientId, updatedAt);
            } catch (error) {
                failures.push(error.message || 'reading-sync-failed');
            }
        }

        if (profilePlan.push) {
            const row = profileToRow(nextProfile, userId);
            const { data, error } = await sb.from('profiles').upsert(row, { onConflict: 'id' }).select('updated_at').single();
            if (error) failures.push(error.message);
            else {
                nextProfile = {
                    ...nextProfile,
                    dirty: false,
                    syncedAt: data?.updated_at || new Date().toISOString(),
                    updatedAt: data?.updated_at || nextProfile.updatedAt
                };
            }
        }

        if (getRev() !== startRev) {
            pending = true;
            return;
        }
        await setState(nextReadings, nextProfile);
        if (failures.length) throw new Error(failures[0]);
    }

    async function syncNow() {
        if (syncing) {
            pending = true;
            return;
        }
        if (!session || !navigator.onLine) {
            publish();
            return;
        }
        syncing = true;
        lastError = null;
        publish();
        try {
            await withTimeout(doSync(), 20000, 'sync-timeout');
        } catch (error) {
            lastError = error?.message || 'sync-failed';
        } finally {
            syncing = false;
            publish();
            if (pending) {
                pending = false;
                syncNow();
            }
        }
    }

    async function init() {
        publish();
        const authError = readAuthErrorFromUrl();
        if (authError) lastError = authError;
        try {
            const sb = await client();
            const { data, error } = await sb.auth.getSession();
            if (error) lastError = error.message;
            session = data?.session || null;
            sb.auth.onAuthStateChange((event, nextSession) => {
                session = nextSession;
                publish();
                if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') syncNow();
                if (event === 'SIGNED_OUT') {
                    session = null;
                    publish();
                }
            });
            cleanAuthParams();
            publish();
            if (session) await syncNow();
        } catch (error) {
            lastError = error?.message || 'cloud-unavailable';
            publish();
        }
    }

    async function signInGoogle() {
        const sb = await client();
        const { error } = await sb.auth.signInWithOAuth({
            provider: 'google',
            options: { redirectTo: redirectTo() }
        });
        if (error) throw error;
    }

    async function signInEmail(email) {
        const sb = await client();
        const { error } = await sb.auth.signInWithOtp({
            email,
            options: { emailRedirectTo: redirectTo() }
        });
        if (error) throw error;
    }

    async function signOut() {
        const sb = await client();
        const { error } = await sb.auth.signOut();
        if (error) throw error;
        session = null;
        lastError = null;
        publish();
    }

    window.addEventListener('online', () => { publish(); syncNow(); });
    window.addEventListener('offline', () => publish());

    return {
        init,
        signInGoogle,
        signInEmail,
        signOut,
        syncNow,
        getSession: () => session,
        publish
    };
}
