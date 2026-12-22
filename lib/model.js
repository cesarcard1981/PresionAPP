// Reglas puras de PresionApp: clasificación, fusión y respaldos.
// classifyBP es la única escala. El README debe describir estas mismas reglas, en este orden.

export const BP_CATEGORIES = [
    { key: 'hyp3', label: 'Hipertensión III', labelEn: 'Hypertension III', color: '#991b1b', bg: 'rgba(153,27,27,0.12)', icon: 'x-circle' },
    { key: 'hyp2', label: 'Hipertensión II', labelEn: 'Hypertension II', color: '#ef4444', bg: 'rgba(239,68,68,0.12)', icon: 'alert-triangle' },
    { key: 'hyp1', label: 'Hipertensión I', labelEn: 'Hypertension I', color: '#f97316', bg: 'rgba(249,115,22,0.12)', icon: 'alert-triangle' },
    { key: 'low', label: 'Hipotensión', labelEn: 'Low blood pressure', color: '#6366f1', bg: 'rgba(99,102,241,0.12)', icon: 'arrow-down-circle' },
    { key: 'high_normal', label: 'Normal-Alta', labelEn: 'High normal', color: '#f59e0b', bg: 'rgba(245,158,11,0.12)', icon: 'alert-circle' },
    { key: 'normal', label: 'Normal', labelEn: 'Normal', color: '#22c55e', bg: 'rgba(34,197,94,0.12)', icon: 'check-circle' },
    { key: 'optimal', label: 'Óptima', labelEn: 'Optimal', color: '#10b981', bg: 'rgba(16,185,129,0.12)', icon: 'check-circle' }
];

export const BP_RULES = [
    { key: 'hyp3', es: 'Sistólica ≥ 180 o diastólica ≥ 110' },
    { key: 'hyp2', es: 'Sistólica ≥ 160 o diastólica ≥ 100' },
    { key: 'hyp1', es: 'Sistólica ≥ 140 o diastólica ≥ 90' },
    { key: 'low', es: 'Sistólica < 90 o diastólica < 60 (solo si no hay hipertensión)' },
    { key: 'high_normal', es: 'Sistólica ≥ 130 o diastólica ≥ 85' },
    { key: 'normal', es: 'Sistólica ≥ 120 o diastólica ≥ 80' },
    { key: 'optimal', es: 'Por debajo de los umbrales anteriores' }
];

export const BP_DESCRIPTIONS = {
    optimal: { es: 'Excelente. Tu presión está en el rango ideal.', en: 'Excellent. Your blood pressure is in the ideal range.' },
    normal: { es: 'Bien. Dentro del rango normal.', en: 'Good. Within the normal range.' },
    high_normal: { es: 'Atención. Ligeramente elevada, controlá la dieta y el descanso.', en: 'Watch out. Slightly elevated — watch diet and rest.' },
    hyp1: { es: 'Consultá tu médico. Hipertensión leve detectada.', en: 'Consult your doctor. Mild hypertension detected.' },
    hyp2: { es: 'Importante. Hipertensión moderada, buscá atención médica.', en: 'Important. Moderate hypertension — seek medical care.' },
    hyp3: { es: 'Urgente. Hipertensión severa, consultá de inmediato.', en: 'Urgent. Severe hypertension — get medical care now.' },
    low: { es: 'Presión baja detectada. Hidratate y consultá si persiste.', en: 'Low blood pressure detected. Hydrate and consult if it persists.' }
};

const CATEGORY_BY_KEY = Object.fromEntries(BP_CATEGORIES.map((c) => [c.key, c]));

export function classifyBP(sys, dia) {
    const s = Number(sys);
    const d = Number(dia);
    if (s >= 180 || d >= 110) return CATEGORY_BY_KEY.hyp3;
    if (s >= 160 || d >= 100) return CATEGORY_BY_KEY.hyp2;
    if (s >= 140 || d >= 90) return CATEGORY_BY_KEY.hyp1;
    if (s < 90 || d < 60) return CATEGORY_BY_KEY.low;
    if (s >= 130 || d >= 85) return CATEGORY_BY_KEY.high_normal;
    if (s >= 120 || d >= 80) return CATEGORY_BY_KEY.normal;
    return CATEGORY_BY_KEY.optimal;
}

export function categoryLabel(category, lang) {
    if (!category) return '';
    return lang === 'en' ? category.labelEn : category.label;
}

export const ARM_TO_DB = { izquierdo: 'left', derecho: 'right' };
export const ARM_FROM_DB = { left: 'izquierdo', right: 'derecho' };
export const POS_TO_DB = { sentado: 'sitting', acostado: 'lying', de_pie: 'standing' };
export const POS_FROM_DB = { sitting: 'sentado', lying: 'acostado', standing: 'de_pie' };

export const ARM_LABELS = { es: { izquierdo: 'Izquierdo', derecho: 'Derecho' }, en: { izquierdo: 'Left', derecho: 'Right' } };
export const POS_LABELS = {
    es: { sentado: 'Sentado', acostado: 'Acostado', de_pie: 'De pie' },
    en: { sentado: 'Sitting', acostado: 'Lying down', de_pie: 'Standing' }
};

export function createSafeStorage(storage) {
    const backend = storage === undefined
        ? (typeof localStorage !== 'undefined' ? localStorage : null)
        : storage;
    return {
        get(key) {
            try { return backend ? backend.getItem(key) : null; } catch { return null; }
        },
        set(key, value) {
            try {
                if (!backend) return false;
                backend.setItem(key, String(value));
                return true;
            } catch { return false; }
        },
        remove(key) {
            try { if (backend) backend.removeItem(key); } catch { /* cuota o modo privado */ }
        }
    };
}

export const safeStorage = createSafeStorage();

export function withTimeout(promise, ms, label = 'timeout') {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(label)), ms);
        Promise.resolve(promise).then(
            (value) => { clearTimeout(timer); resolve(value); },
            (error) => { clearTimeout(timer); reject(error); }
        );
    });
}

export function newClientId() {
    if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = Math.random() * 16 | 0;
        return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
}

export function defaultProfile() {
    return {
        displayName: '',
        age: null,
        medication: 'no',
        targetSys: 120,
        targetDia: 80,
        language: 'es',
        theme: 'light',
        reminderSettings: { times: [], onboardingDone: false },
        onboardingDone: false,
        updatedAt: new Date(0).toISOString(),
        syncedAt: null,
        dirty: false
    };
}

function pad(n) { return String(n).padStart(2, '0'); }

export function stampFromDate(date) {
    const d = date instanceof Date ? date : new Date(date);
    const safe = Number.isNaN(d.getTime()) ? new Date() : d;
    return {
        measuredAt: safe.toISOString(),
        date: `${safe.getFullYear()}-${pad(safe.getMonth() + 1)}-${pad(safe.getDate())}`,
        time: `${pad(safe.getHours())}:${pad(safe.getMinutes())}`
    };
}

export function stampFromLocalDateTime(dateStr, timeStr) {
    const date = String(dateStr || '').trim();
    const time = String(timeStr || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}/.test(time)) return null;
    const parsed = new Date(`${date}T${time.slice(0, 5)}:00`);
    if (Number.isNaN(parsed.getTime())) return null;
    const stamped = stampFromDate(parsed);
    if (stamped.date !== date || stamped.time !== time.slice(0, 5)) return null;
    return stamped;
}

export function applyReadingDateTime(reading, dateStr, timeStr) {
    const stamp = stampFromLocalDateTime(dateStr, timeStr);
    if (!stamp || !reading) return null;
    return { ...reading, ...stamp };
}

export function lastNDaysReadings(readings, days, now = Date.now()) {
    const windowMs = Number(days) * 86400000;
    if (!Number.isFinite(windowMs) || windowMs <= 0) return [];
    const cutoff = now - windowMs;
    return sortReadings((readings || []).filter((reading) => {
        if (!reading || reading.deleted) return false;
        const ts = Date.parse(reading.measuredAt);
        return Number.isFinite(ts) && ts >= cutoff;
    }));
}

export function aggregateByDay(readings) {
    const groups = new Map();
    for (const reading of sortReadings((readings || []).filter((item) => item && !item.deleted))) {
        const date = readingDate(reading);
        if (!date) continue;
        if (!groups.has(date)) groups.set(date, []);
        groups.get(date).push(reading);
    }
    return [...groups.entries()].map(([date, list]) => {
        const sys = list.map((item) => Number(item.systolic));
        const dia = list.map((item) => Number(item.diastolic));
        const avg = (arr) => Math.round(arr.reduce((sum, n) => sum + n, 0) / arr.length);
        return {
            date,
            count: list.length,
            avgSys: avg(sys),
            avgDia: avg(dia),
            minSys: Math.min(...sys),
            maxSys: Math.max(...sys),
            minDia: Math.min(...dia),
            maxDia: Math.max(...dia)
        };
    });
}

function normalizeArm(value) {
    if (!value) return null;
    if (ARM_TO_DB[value]) return value;
    return ARM_FROM_DB[value] || null;
}

function normalizePosition(value) {
    if (!value) return null;
    if (POS_TO_DB[value]) return value;
    return POS_FROM_DB[value] || null;
}

function normalizeMed(value) {
    if (value === true || value === 'si' || value === 'true' || value === 'yes') return true;
    if (value === false || value === 'no' || value === 'false') return false;
    return null;
}

export function normalizeReading(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const systolic = Number(raw.systolic);
    const diastolic = Number(raw.diastolic);
    if (!Number.isFinite(systolic) || !Number.isFinite(diastolic)) return null;

    let measuredAt = raw.measuredAt || raw.measured_at || null;
    if (!measuredAt && raw.timestamp) {
        const fromTs = new Date(Number(raw.timestamp));
        if (!Number.isNaN(fromTs.getTime())) measuredAt = fromTs.toISOString();
    }
    let date = raw.date || null;
    let time = raw.time || null;
    if (!measuredAt && date) {
        const parsed = new Date(`${date}T${time || '00:00'}`);
        measuredAt = Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
    }
    if (!measuredAt) measuredAt = new Date().toISOString();
    if (!date || !time) {
        const stamped = stampFromDate(measuredAt);
        date = date || stamped.date;
        time = time || stamped.time;
    }

    let pulse = raw.pulse == null || raw.pulse === '' ? null : Number(raw.pulse);
    if (pulse != null && !Number.isFinite(pulse)) pulse = null;

    const tags = Array.isArray(raw.tags) ? raw.tags.map(String) : [];
    return {
        clientId: String(raw.clientId || raw.client_id || newClientId()),
        systolic,
        diastolic,
        pulse,
        measuredAt,
        date,
        time,
        notes: raw.notes ? String(raw.notes) : '',
        arm: normalizeArm(raw.arm),
        position: normalizePosition(raw.position),
        medicationTaken: normalizeMed(raw.medicationTaken != null ? raw.medicationTaken : raw.medication_taken),
        tags,
        updatedAt: raw.updatedAt || raw.updated_at || measuredAt,
        syncedAt: raw.syncedAt || null,
        dirty: !!raw.dirty,
        deleted: !!raw.deleted,
        needsClientIdPush: !!raw.needsClientIdPush,
        syncBlocked: !!raw.syncBlocked
    };
}

export function readingFingerprint(reading) {
    return [
        reading.measuredAt,
        Number(reading.systolic),
        Number(reading.diastolic),
        reading.pulse ?? '',
        reading.arm ?? '',
        reading.position ?? ''
    ].join('|');
}

export function readingIsSyncable(reading) {
    const s = Number(reading.systolic);
    const d = Number(reading.diastolic);
    return s >= 40 && s <= 300 && d >= 20 && d <= 200;
}

export function sortReadings(list) {
    return [...list].sort((a, b) => String(a.measuredAt).localeCompare(String(b.measuredAt)));
}

export function readingFromRow(row) {
    const reading = normalizeReading({
        clientId: row.client_id || `remote:${row.id}`,
        systolic: row.systolic,
        diastolic: row.diastolic,
        pulse: row.pulse,
        measuredAt: row.measured_at,
        notes: row.notes,
        arm: row.arm,
        position: row.position,
        medicationTaken: row.medication_taken,
        tags: row.tags,
        updatedAt: row.updated_at,
        syncedAt: row.updated_at,
        dirty: false,
        needsClientIdPush: !row.client_id
    });
    return reading;
}

export function readingToRow(reading, userId) {
    let pulse = reading.pulse == null ? null : Number(reading.pulse);
    if (pulse != null && (!Number.isFinite(pulse) || pulse < 20 || pulse > 250)) pulse = null;
    return {
        user_id: userId,
        client_id: reading.clientId,
        systolic: Math.round(Number(reading.systolic)),
        diastolic: Math.round(Number(reading.diastolic)),
        pulse: pulse == null ? null : Math.round(pulse),
        measured_at: reading.measuredAt,
        notes: reading.notes || null,
        arm: ARM_TO_DB[reading.arm] || null,
        position: POS_TO_DB[reading.position] || null,
        medication_taken: reading.medicationTaken === true ? true : reading.medicationTaken === false ? false : null,
        tags: Array.isArray(reading.tags) ? reading.tags : []
    };
}

function dedupeByClientId(list) {
    const map = new Map();
    for (const item of list) map.set(item.clientId, item);
    return [...map.values()];
}

export function planSync(localReadings, remoteRows) {
    const local = (localReadings || []).map(normalizeReading).filter(Boolean);
    const remote = (remoteRows || []).map(readingFromRow).filter(Boolean);
    const remoteByClient = new Map(remote.map((r) => [r.clientId, r]));
    const localIds = new Set(local.map((r) => r.clientId));
    const next = [];
    const upserts = [];
    const deletes = [];

    for (const item of local) {
        const remoteItem = remoteByClient.get(item.clientId);
        if (item.deleted) {
            if (remoteItem) {
                deletes.push(item.clientId);
                next.push(item);
            }
            continue;
        }
        if (!readingIsSyncable(item)) {
            next.push({ ...item, dirty: false, syncBlocked: true });
            continue;
        }
        if (!remoteItem || item.dirty || item.needsClientIdPush) {
            upserts.push(item);
            next.push(item);
            continue;
        }
        const remoteTs = Date.parse(remoteItem.updatedAt) || 0;
        const syncedTs = Date.parse(item.syncedAt || '') || 0;
        if (remoteTs > syncedTs + 1000) next.push(remoteItem);
        else next.push(item);
    }

    for (const item of remote) {
        if (localIds.has(item.clientId)) continue;
        next.push(item);
        if (item.needsClientIdPush && readingIsSyncable(item)) upserts.push(item);
    }

    return {
        readings: sortReadings(dedupeByClientId(next)),
        upserts,
        deletes
    };
}

function clampInt(value, min, max, fallback) {
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
}

export function profileToRow(profile, userId) {
    const times = Array.isArray(profile.reminderSettings?.times)
        ? profile.reminderSettings.times.filter(Boolean).slice(0, 2)
        : [];
    const age = profile.age == null || profile.age === ''
        ? null
        : clampInt(profile.age, 1, 130, null);
    return {
        id: userId,
        display_name: profile.displayName ? String(profile.displayName).slice(0, 120) : null,
        age: age == null ? null : age,
        medication: profile.medication === 'si' ? 'si' : 'no',
        target_sys: clampInt(profile.targetSys, 60, 260, 120),
        target_dia: clampInt(profile.targetDia, 30, 160, 80),
        language: profile.language === 'en' ? 'en' : 'es',
        theme: profile.theme === 'dark' ? 'dark' : 'light',
        reminder_settings: {
            times,
            onboardingDone: !!profile.onboardingDone
        }
    };
}

export function profileFromRow(row) {
    const settings = row?.reminder_settings && typeof row.reminder_settings === 'object' ? row.reminder_settings : {};
    const times = Array.isArray(settings.times) ? settings.times.filter(Boolean).slice(0, 2) : [];
    const profile = defaultProfile();
    profile.displayName = row.display_name || '';
    profile.age = row.age ?? null;
    profile.medication = row.medication === 'si' ? 'si' : 'no';
    profile.targetSys = row.target_sys ?? 120;
    profile.targetDia = row.target_dia ?? 80;
    profile.language = row.language === 'en' ? 'en' : 'es';
    profile.theme = row.theme === 'dark' ? 'dark' : 'light';
    profile.onboardingDone = !!settings.onboardingDone;
    profile.reminderSettings = { times, onboardingDone: profile.onboardingDone };
    profile.updatedAt = row.updated_at || new Date().toISOString();
    profile.syncedAt = row.updated_at || null;
    profile.dirty = false;
    return profile;
}

export function planProfile(localProfile, remoteRow) {
    const local = { ...defaultProfile(), ...(localProfile || {}) };
    if (!remoteRow) return { profile: { ...local, dirty: true }, push: true };
    const remote = profileFromRow(remoteRow);
    if (local.dirty) return { profile: local, push: true };
    const remoteTs = Date.parse(remote.updatedAt) || 0;
    const syncedTs = Date.parse(local.syncedAt || '') || 0;
    if (remoteTs > syncedTs + 1000) return { profile: remote, push: false };
    return { profile: local, push: false };
}

export function markReadingClean(readings, clientId, serverUpdatedAt) {
    return readings.map((reading) => {
        if (reading.clientId !== clientId || reading.deleted) return reading;
        return {
            ...reading,
            dirty: false,
            needsClientIdPush: false,
            syncBlocked: false,
            syncedAt: serverUpdatedAt,
            updatedAt: serverUpdatedAt || reading.updatedAt
        };
    });
}

export function dropTombstones(readings, deletedIds) {
    const gone = new Set(deletedIds);
    return readings.filter((reading) => !(reading.deleted && gone.has(reading.clientId)));
}

export function buildBackup(profile, readings) {
    const source = profile || defaultProfile();
    return {
        app: 'PresionApp',
        version: 1,
        exportedAt: new Date().toISOString(),
        profile: {
            displayName: source.displayName || '',
            age: source.age ?? null,
            medication: source.medication === 'si' ? 'si' : 'no',
            targetSys: source.targetSys ?? 120,
            targetDia: source.targetDia ?? 80,
            language: source.language === 'en' ? 'en' : 'es',
            theme: source.theme === 'dark' ? 'dark' : 'light',
            reminderSettings: source.reminderSettings || { times: [], onboardingDone: !!source.onboardingDone },
            onboardingDone: !!source.onboardingDone
        },
        readings: sortReadings((readings || []).filter((r) => r && !r.deleted)).map((r) => ({
            clientId: r.clientId,
            systolic: r.systolic,
            diastolic: r.diastolic,
            pulse: r.pulse ?? null,
            measuredAt: r.measuredAt,
            date: r.date,
            time: r.time,
            notes: r.notes || '',
            arm: r.arm || null,
            position: r.position || null,
            medicationTaken: r.medicationTaken ?? null,
            tags: r.tags || [],
            updatedAt: r.updatedAt
        }))
    };
}

export function parseBackup(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data) || !Array.isArray(data.readings)) {
        throw new Error('invalid backup');
    }
    return data;
}

export function importReadings(existing, incomingList) {
    const current = (existing || []).map(normalizeReading).filter(Boolean);
    const ids = new Set(current.map((r) => r.clientId));
    const fingerprints = new Set(current.filter((r) => !r.deleted).map(readingFingerprint));
    const added = [];
    let skipped = 0;
    for (const raw of incomingList || []) {
        const reading = normalizeReading(raw);
        if (!reading) { skipped += 1; continue; }
        const fingerprint = readingFingerprint(reading);
        if (ids.has(reading.clientId) || fingerprints.has(fingerprint)) { skipped += 1; continue; }
        const row = { ...reading, dirty: true, deleted: false, syncedAt: null, needsClientIdPush: false };
        added.push(row);
        ids.add(row.clientId);
        fingerprints.add(fingerprint);
    }
    return { readings: sortReadings([...current, ...added]), added: added.length, skipped };
}

export function mergeImportedProfile(current, incoming) {
    const profile = { ...defaultProfile(), ...(current || {}) };
    if (!incoming || typeof incoming !== 'object') return { profile, changed: false };
    let changed = false;
    const copy = ['displayName', 'age', 'medication', 'targetSys', 'targetDia', 'language', 'theme'];
    for (const key of copy) {
        if (incoming[key] != null && incoming[key] !== '') {
            profile[key] = incoming[key];
            changed = true;
        }
    }
    if (incoming.onboardingDone === true) {
        profile.onboardingDone = true;
        changed = true;
    }
    if (incoming.reminderSettings && typeof incoming.reminderSettings === 'object') {
        const times = Array.isArray(incoming.reminderSettings.times)
            ? incoming.reminderSettings.times.filter(Boolean).slice(0, 2)
            : (profile.reminderSettings?.times || []);
        profile.reminderSettings = { times, onboardingDone: !!profile.onboardingDone };
        changed = true;
    }
    if (profile.medication !== 'si') profile.medication = 'no';
    if (profile.language !== 'en') profile.language = 'es';
    if (profile.theme !== 'dark') profile.theme = 'light';
    if (changed) profile.dirty = true;
    return { profile, changed };
}

export function readingHour(reading) {
    if (reading.time && /^\d{2}:\d{2}/.test(reading.time)) return Number(reading.time.slice(0, 2));
    const date = new Date(reading.measuredAt);
    return Number.isNaN(date.getTime()) ? 0 : date.getHours();
}

export function readingDate(reading) {
    if (reading.date && /^\d{4}-\d{2}-\d{2}$/.test(reading.date)) return reading.date;
    const date = new Date(reading.measuredAt);
    if (Number.isNaN(date.getTime())) return '';
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function filterByDateRange(readings, from, to) {
    return (readings || []).filter((reading) => {
        if (!reading || reading.deleted) return false;
        const date = readingDate(reading);
        if (from && date < from) return false;
        if (to && date > to) return false;
        return true;
    });
}

function averagePair(list) {
    if (!list.length) return null;
    const systolic = Math.round(list.reduce((sum, r) => sum + Number(r.systolic), 0) / list.length);
    const diastolic = Math.round(list.reduce((sum, r) => sum + Number(r.diastolic), 0) / list.length);
    return { systolic, diastolic, count: list.length };
}

export function summarizeReadings(readings, from, to) {
    const inRange = sortReadings(filterByDateRange(readings, from, to));
    const morning = inRange.filter((r) => { const h = readingHour(r); return h >= 5 && h < 12; });
    const night = inRange.filter((r) => { const h = readingHour(r); return h >= 18 && h < 24; });
    const counts = {};
    for (const rule of BP_RULES) counts[rule.key] = 0;
    for (const reading of inRange) {
        const category = classifyBP(reading.systolic, reading.diastolic);
        counts[category.key] = (counts[category.key] || 0) + 1;
    }
    return {
        inRange,
        morning: averagePair(morning),
        night: averagePair(night),
        counts,
        total: inRange.length
    };
}

function csvCell(value) {
    const text = value == null ? '' : String(value);
    if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
    return text;
}

export function readingsToCsv(readings, lang = 'es') {
    const headers = lang === 'en'
        ? ['date', 'time', 'systolic', 'diastolic', 'pulse', 'category', 'arm', 'position', 'medication_taken', 'notes']
        : ['fecha', 'hora', 'sistolica', 'diastolica', 'pulso', 'estado', 'brazo', 'posicion', 'medicacion', 'notas'];
    const lines = [headers.join(',')];
    for (const reading of readings) {
        const category = classifyBP(reading.systolic, reading.diastolic);
        const med = reading.medicationTaken === true ? (lang === 'en' ? 'yes' : 'si')
            : reading.medicationTaken === false ? 'no' : '';
        lines.push([
            readingDate(reading),
            reading.time || '',
            reading.systolic,
            reading.diastolic,
            reading.pulse ?? '',
            categoryLabel(category, lang),
            (lang === 'en' ? ARM_LABELS.en : ARM_LABELS.es)[reading.arm] || '',
            (lang === 'en' ? POS_LABELS.en : POS_LABELS.es)[reading.position] || '',
            med,
            reading.notes || ''
        ].map(csvCell).join(','));
    }
    return lines.join('\n');
}

export function countDirty(readings, profile) {
    const readingDirty = (readings || []).filter((r) => r && (r.dirty || r.deleted || r.needsClientIdPush) && !r.syncBlocked).length;
    return readingDirty + (profile?.dirty ? 1 : 0);
}

function foldHeader(value) {
    return String(value || '')
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .replace(/[^a-z0-9]+/g, '_');
}

const CSV_HEADER_ALIASES = {
    fecha: 'date',
    date: 'date',
    hora: 'time',
    time: 'time',
    sistolica: 'systolic',
    systolic: 'systolic',
    diastolica: 'diastolic',
    diastolic: 'diastolic',
    pulso: 'pulse',
    pulse: 'pulse',
    brazo: 'arm',
    arm: 'arm',
    posicion: 'position',
    position: 'position',
    medicacion: 'medicationTaken',
    medication_taken: 'medicationTaken',
    medication: 'medicationTaken',
    notas: 'notes',
    notes: 'notes',
    clientid: 'clientId',
    client_id: 'clientId'
};

function parseArmLabel(value) {
    const text = foldHeader(value);
    if (text === 'izquierdo' || text === 'left') return 'izquierdo';
    if (text === 'derecho' || text === 'right') return 'derecho';
    return null;
}

function parsePositionLabel(value) {
    const text = foldHeader(value);
    if (text === 'sentado' || text === 'sitting') return 'sentado';
    if (text === 'acostado' || text === 'lying' || text === 'lying_down') return 'acostado';
    if (text === 'de_pie' || text === 'standing') return 'de_pie';
    return null;
}

export function parseCsv(text) {
    const source = String(text || '').replace(/^\uFEFF/, '');
    const rows = [];
    let row = [];
    let cell = '';
    let quoted = false;
    for (let i = 0; i < source.length; i += 1) {
        const ch = source[i];
        if (quoted) {
            if (ch === '"') {
                if (source[i + 1] === '"') {
                    cell += '"';
                    i += 1;
                } else {
                    quoted = false;
                }
            } else {
                cell += ch;
            }
            continue;
        }
        if (ch === '"') {
            quoted = true;
            continue;
        }
        if (ch === ',') {
            row.push(cell);
            cell = '';
            continue;
        }
        if (ch === '\n' || ch === '\r') {
            if (ch === '\r' && source[i + 1] === '\n') i += 1;
            row.push(cell);
            if (row.some((value) => String(value).trim() !== '')) rows.push(row);
            row = [];
            cell = '';
            continue;
        }
        cell += ch;
    }
    row.push(cell);
    if (row.some((value) => String(value).trim() !== '')) rows.push(row);
    return rows;
}

export function csvToReadings(text) {
    const rows = parseCsv(text);
    if (rows.length < 2) throw new Error('invalid csv');
    const headers = rows[0].map((header) => CSV_HEADER_ALIASES[foldHeader(header)] || null);
    if (!headers.includes('systolic') || !headers.includes('diastolic') || !headers.includes('date')) {
        throw new Error('invalid csv');
    }
    const readings = [];
    for (const row of rows.slice(1)) {
        const raw = {};
        headers.forEach((key, index) => {
            if (!key) return;
            raw[key] = row[index] == null ? '' : String(row[index]).trim();
        });
        if (!raw.systolic && !raw.diastolic) continue;
        const stamp = stampFromLocalDateTime(raw.date, raw.time || '00:00');
        const reading = normalizeReading({
            clientId: raw.clientId || undefined,
            systolic: raw.systolic,
            diastolic: raw.diastolic,
            pulse: raw.pulse,
            date: stamp?.date || raw.date,
            time: stamp?.time || raw.time || '00:00',
            measuredAt: stamp?.measuredAt,
            notes: raw.notes,
            arm: parseArmLabel(raw.arm),
            position: parsePositionLabel(raw.position),
            medicationTaken: raw.medicationTaken
        });
        if (reading) readings.push(reading);
    }
    if (!readings.length) throw new Error('invalid csv');
    return readings;
}

export function importCsvReadings(existing, text) {
    return importReadings(existing, csvToReadings(text));
}
