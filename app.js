import {
    ARM_LABELS,
    BP_CATEGORIES,
    BP_DESCRIPTIONS,
    POS_LABELS,
    aggregateByDay,
    applyReadingDateTime,
    buildBackup,
    categoryLabel,
    classifyBP,
    defaultProfile,
    importCsvReadings,
    importReadings,
    lastNDaysReadings,
    mergeImportedProfile,
    newClientId,
    parseBackup,
    readingDate,
    readingsToCsv,
    safeStorage,
    sortReadings,
    stampFromDate,
    stampFromLocalDateTime,
    summarizeReadings
} from './lib/model.js';
import { loadState, requestPersistentStorage, saveState } from './lib/storage.js';
import { createSyncController } from './lib/sync.js';

const T = {
    es: {
        last_measurement: 'Última Medición', weekly_avg: 'Promedio Semanal',
        readings_count: 'Basado en lecturas', heart_rate: 'Ritmo Cardíaco',
        weekly_trend: 'Tendencia Semanal', monthly_trend: 'Tendencia Mensual',
        weekly_caption: 'Líneas y puntos por toma, con las líneas objetivo del perfil.',
        monthly_caption: 'Barras de rango diario sistólica–diastólica y tendencia media del mes.',
        filter_7: '7 Días', filter_30: '30 Días',
        recent_history: 'Mediciones Recientes', view_all: 'Ver todo',
        date: 'Fecha', time: 'Hora', pressure: 'Presión (S/D)', pulse: 'Pulso',
        notes: 'Notas', settings: 'Ajustes', dark_mode: 'Modo Oscuro',
        dark_mode_desc: 'Cambia el fondo a negro para mayor comodidad visual',
        language: 'Idioma', language_desc: 'Seleccioná tu idioma preferido',
        new_entry_title: 'Añadir Nueva Medición', edit_entry_title: 'Modificar Medición',
        systolic: 'Sistólica (Alta)', diastolic: 'Diastólica (Baja)', pulse_bpm: 'Pulso (BPM)',
        systolic_short: 'Sistólica', diastolic_short: 'Diastólica',
        optional: '(Opcional)', notes_field: 'Notas (Opcional)', save_entry: 'Guardar', cancel: 'Cancelar',
        empty_title: '¡Comenzá tu primer registro!',
        empty_desc: 'Todavía no hay mediciones. Podés anotar la primera sin crear una cuenta.',
        nav_dashboard: 'Dashboard', nav_history: 'Historial', nav_reports: 'Reportes',
        nav_dashboard_short: 'Dash', nav_chart: 'Gráfico',
        profile_picture: 'Foto de perfil', profile_picture_desc: 'Personalizá tu avatar o subí una foto. Queda en este dispositivo.',
        upload_photo: 'Subir Foto', saving: 'Guardando...',
        export_pdf: 'Exportar PDF', new_entry: 'Nueva Medición',
        import_readings: 'Importar mediciones', export_readings: 'Exportar mediciones',
        import_help: 'Elegí el formato. Si una medición ya existe, no se duplica.',
        import_json_help: 'Backup completo de PresionApp, con perfil y mediciones.',
        import_csv_help: 'Planilla con fecha, hora, sistólica, diastólica, pulso y notas.',
        export_help: 'Elegí el formato. El PDF incluye el rango de fechas y los gráficos semanal y mensual.',
        export_pdf_help: 'Informe para el médico, con tabla y gráficos.',
        export_csv_help: 'Planilla para abrir en Excel o Google Sheets.',
        export_json_help: 'Backup completo para restaurar en PresionApp.',
        optional_details: 'Detalles opcionales',
        reminder_local_note: 'Las alertas locales funcionan mientras la app esté abierta. Si cerrás la pestaña o la app, el navegador no puede mostrarlas.',
        confirm_delete: '¿Borrar esta medición?',
        status_local: 'Solo en este dispositivo',
        status_synced: 'Sincronizado',
        status_pending: 'Pendiente de sincronizar',
        status_syncing: 'Sincronizando…',
        cloud_backup: 'Respaldar en la nube',
        account: 'Cuenta',
        sign_out: 'Cerrar sesión',
        local_name: 'En este dispositivo',
        privacy_heading: 'Privacidad',
        privacy_desc: 'Tus mediciones quedan en este dispositivo, salvo que elijas respaldarlas en tu cuenta.',
        privacy_link: 'Política de Privacidad'
    },
    en: {
        last_measurement: 'Last measurement', weekly_avg: 'Weekly average',
        readings_count: 'Based on readings', heart_rate: 'Heart rate',
        weekly_trend: 'Weekly trend', monthly_trend: 'Monthly trend',
        weekly_caption: 'Smooth lines and a point per reading, with the profile target lines.',
        monthly_caption: 'Daily systolic–diastolic range bars and the monthly average trend.',
        filter_7: '7 days', filter_30: '30 days',
        recent_history: 'Recent readings', view_all: 'View all',
        date: 'Date', time: 'Time', pressure: 'Pressure (S/D)', pulse: 'Pulse',
        notes: 'Notes', settings: 'Settings', dark_mode: 'Dark mode',
        dark_mode_desc: 'Switch the background to black for visual comfort',
        language: 'Language', language_desc: 'Choose your preferred language',
        new_entry_title: 'Add new measurement', edit_entry_title: 'Edit measurement',
        systolic: 'Systolic (high)', diastolic: 'Diastolic (low)', pulse_bpm: 'Pulse (BPM)',
        systolic_short: 'Systolic', diastolic_short: 'Diastolic',
        optional: '(Optional)', notes_field: 'Notes (optional)', save_entry: 'Save', cancel: 'Cancel',
        empty_title: 'Start your first record!',
        empty_desc: 'There are no measurements yet. You can add the first one without an account.',
        nav_dashboard: 'Dashboard', nav_history: 'History', nav_reports: 'Reports',
        nav_dashboard_short: 'Dash', nav_chart: 'Chart',
        profile_picture: 'Profile photo', profile_picture_desc: 'Customize your avatar or upload a photo. It stays on this device.',
        upload_photo: 'Upload photo', saving: 'Saving...',
        export_pdf: 'Export PDF', new_entry: 'New measurement',
        import_readings: 'Import readings', export_readings: 'Export readings',
        import_help: 'Choose a format. Existing readings are not duplicated.',
        import_json_help: 'Full PresionApp backup, including profile and readings.',
        import_csv_help: 'Spreadsheet with date, time, systolic, diastolic, pulse and notes.',
        export_help: 'Choose a format. The PDF includes the date range plus weekly and monthly charts.',
        export_pdf_help: 'Doctor report with the readings table and charts.',
        export_csv_help: 'Spreadsheet for Excel or Google Sheets.',
        export_json_help: 'Full backup to restore in PresionApp.',
        optional_details: 'Optional details',
        reminder_local_note: 'Local alerts work while the app stays open. If you close the tab or the app, the browser cannot show them.',
        confirm_delete: 'Delete this measurement?',
        status_local: 'On this device only',
        status_synced: 'Synced',
        status_pending: 'Waiting to sync',
        status_syncing: 'Syncing…',
        cloud_backup: 'Back up to the cloud',
        account: 'Account',
        sign_out: 'Sign out',
        local_name: 'On this device',
        privacy_heading: 'Privacy',
        privacy_desc: 'Your readings stay on this device unless you choose to back them up to your account.',
        privacy_link: 'Privacy Policy'
    }
};

const AVATAR_COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b'];

let state = { readings: [], profile: defaultProfile() };
let rev = 0;
let editingId = null;
let chartDays = 7;
let searchQuery = '';
let currentLang = safeStorage.get('lang') === 'en' ? 'en' : 'es';
let currentTheme = safeStorage.get('theme') === 'dark' ? 'dark' : 'light';
let myChart = null;
let syncStatus = { session: null, syncing: false, lastError: null, online: true, dirty: 0, cloudReady: false };
let deferredInstall = null;
let toastTimer = null;
const sparkInstances = {};
const reminderTimers = {};

const histBody = document.getElementById('historyTableBody');
const entryModal = document.getElementById('entryModal');
const entryForm = document.getElementById('entryForm');
const settingsModal = document.getElementById('settingsModal');
const reminderModal = document.getElementById('reminderModal');
const accountModal = document.getElementById('accountModal');
const importModal = document.getElementById('importModal');
const exportModal = document.getElementById('exportModal');
const onboardModal = document.getElementById('onboardingModal');
const langSelect = document.getElementById('languageSelect');
const themeToggle = document.getElementById('themeToggle');
const emptyState = document.getElementById('emptyState');
const dashGrid = document.querySelector('.dashboard-grid');
const sidebar = document.querySelector('.sidebar');
const sidebarToggle = document.getElementById('sidebarToggle');
const loadingOverlay = document.getElementById('loadingOverlay');

function t(key) {
    return T[currentLang][key] || T.es[key] || key;
}

function hideOverlay() {
    if (!loadingOverlay) return;
    loadingOverlay.classList.add('fade-out');
    loadingOverlay.style.display = 'none';
}

function icons() {
    if (window.lucide?.createIcons) lucide.createIcons();
}

function toast(message) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

function activeReadings() {
    return sortReadings(state.readings.filter((r) => !r.deleted));
}

function avatarSrc() {
    return safeStorage.get('pa_avatar') || './icons/icon-192.png';
}

function avatarDataUri(color) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="${color}"/><circle cx="40" cy="30" r="14" fill="#fff"/><ellipse cx="40" cy="68" rx="22" ry="16" fill="#fff"/></svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function applyAvatar(src) {
    document.querySelectorAll('.user-profile img, #settingsAvatarPreview').forEach((img) => { img.src = src; });
}

function touchProfile(profile) {
    return { ...profile, dirty: true, updatedAt: new Date().toISOString() };
}

async function persist() {
    await saveState(state.readings, state.profile);
}

async function commit(readings, profile) {
    rev += 1;
    state.readings = sortReadings(readings);
    state.profile = profile;
    await persist();
    applyProfileChrome();
    render();
    sync.publish();
    sync.syncNow();
}

function migrateLegacy(profile) {
    const next = { ...defaultProfile(), ...profile };
    const times = [...(next.reminderSettings?.times || [])];
    const r1 = safeStorage.get('pa_reminder1');
    const r2 = safeStorage.get('pa_reminder2');
    if (!times[0] && r1) times[0] = r1;
    if (!times[1] && r2) times[1] = r2;
    const pending = safeStorage.get('pa_profile_pending');
    if (pending && !next.onboardingDone) {
        try {
            const parsed = JSON.parse(pending);
            if (parsed.age != null) next.age = parsed.age;
            if (parsed.medication) next.medication = parsed.medication === 'si' ? 'si' : 'no';
            if (parsed.targetSys) next.targetSys = parsed.targetSys;
            if (parsed.targetDia) next.targetDia = parsed.targetDia;
            if (parsed.onboardingDone) next.onboardingDone = true;
        } catch { /* respaldo viejo ilegible */ }
    }
    const lang = safeStorage.get('lang');
    const theme = safeStorage.get('theme');
    if (!next.dirty) {
        if (lang === 'en' || lang === 'es') next.language = lang;
        if (theme === 'dark' || theme === 'light') next.theme = theme;
    }
    next.reminderSettings = { times: times.filter(Boolean).slice(0, 2), onboardingDone: !!next.onboardingDone };
    return next;
}

function applyProfileChrome() {
    currentLang = state.profile.language === 'en' ? 'en' : 'es';
    currentTheme = state.profile.theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', currentTheme);
    document.documentElement.lang = currentLang;
    safeStorage.set('lang', currentLang);
    safeStorage.set('theme', currentTheme);
    applyTranslations();
    updateThemeUI();
    applyAvatar(avatarSrc());
    const name = state.profile.displayName || t('local_name');
    const nameEl = document.querySelector('.user-name');
    if (nameEl) nameEl.textContent = name;
}

function statusKey() {
    if (syncStatus.syncing) return 'syncing';
    if (!syncStatus.session) return 'local';
    if (!syncStatus.online || syncStatus.dirty > 0 || syncStatus.lastError) return 'pending';
    return 'synced';
}

function renderSyncStatus() {
    const key = statusKey();
    const label = t(`status_${key}`);
    const chip = document.getElementById('syncChip');
    if (chip) {
        chip.dataset.state = key;
        chip.textContent = label;
        chip.title = syncStatus.lastError || label;
    }
    const sidebarStatus = document.getElementById('sidebarSyncStatus');
    if (sidebarStatus) sidebarStatus.textContent = label;
    const signedIn = !!syncStatus.session;
    const accountLabel = document.getElementById('accountBtnLabel');
    const cloudLabel = document.getElementById('cloudBtnLabel');
    if (accountLabel) accountLabel.textContent = signedIn ? t('sign_out') : t('cloud_backup');
    if (cloudLabel) cloudLabel.textContent = signedIn ? t('account') : t('cloud_backup');
    const signedOut = document.getElementById('accountSignedOut');
    const signedInBox = document.getElementById('accountSignedIn');
    signedOut?.classList.toggle('hidden', signedIn);
    signedInBox?.classList.toggle('hidden', !signedIn);
    const emailEl = document.getElementById('accountEmail');
    if (emailEl && syncStatus.session) {
        emailEl.textContent = syncStatus.session.user.email || syncStatus.session.user.id;
    }
    const detail = document.getElementById('accountSyncDetail');
    if (detail) {
        detail.textContent = syncStatus.lastError
            ? `${label}. ${syncStatus.lastError}`
            : label;
    }
    const errorBox = document.getElementById('accountError');
    if (errorBox) {
        errorBox.textContent = syncStatus.lastError || '';
        errorBox.classList.toggle('hidden', !syncStatus.lastError || !accountModal || accountModal.style.display !== 'flex');
    }
}

function applyTranslations() {
    const texts = T[currentLang];
    document.querySelectorAll('[data-i18n]').forEach((el) => {
        const key = el.getAttribute('data-i18n');
        if (texts[key]) el.textContent = texts[key];
    });
    if (langSelect) langSelect.value = currentLang;
    updateChartChrome();
    renderSyncStatus();
}

function updateThemeUI() {
    if (!themeToggle) return;
    const icon = themeToggle.querySelector('i');
    if (icon) {
        icon.setAttribute('data-lucide', currentTheme === 'dark' ? 'sun' : 'moon');
        icons();
    }
}

function formatDate(dateStr) {
    if (!dateStr) return '';
    const [y, m, d] = dateStr.split('-');
    if (!y || !m || !d) return dateStr;
    return `${d}-${m}-${y.slice(-2)}`;
}

function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
}

function readingMeta(reading) {
    const bits = [];
    if (reading.arm) bits.push(ARM_LABELS[currentLang][reading.arm]);
    if (reading.position) bits.push(POS_LABELS[currentLang][reading.position]);
    if (reading.medicationTaken === true) bits.push(currentLang === 'en' ? 'Medication taken' : 'Tomó medicación');
    if (reading.medicationTaken === false) bits.push(currentLang === 'en' ? 'No medication' : 'Sin medicación');
    if (reading.notes) bits.push(reading.notes);
    return bits.join(' · ') || '-';
}

function getTrend(arr, key) {
    if (arr.length < 2) return null;
    const recent = arr.slice(-Math.min(5, arr.length));
    const prev = arr.slice(-Math.min(10, arr.length), -Math.min(5, arr.length));
    if (!prev.length) return null;
    const avgRecent = recent.reduce((a, b) => a + Number(b[key]), 0) / recent.length;
    const avgPrev = prev.reduce((a, b) => a + Number(b[key]), 0) / prev.length;
    return Math.round(avgRecent - avgPrev);
}

function renderTrend(elId, diff) {
    const el = document.getElementById(elId);
    if (!el) return;
    if (diff === null) { el.innerHTML = ''; return; }
    const improved = diff < 0;
    const arrow = diff < 0 ? '↓' : diff > 0 ? '↑' : '→';
    const cls = diff === 0 ? '' : improved ? 'up' : 'down';
    const sign = diff > 0 ? '+' : '';
    const suffix = currentLang === 'en' ? 'vs previous readings' : 'vs tomas anteriores';
    el.innerHTML = `<span class="stat-trend ${cls}">${arrow} ${sign}${diff} ${suffix}</span>`;
}

function drawSparkline(canvasId, data, color) {
    const ctx = document.getElementById(canvasId)?.getContext('2d');
    if (!ctx || !data.length || !window.Chart) return;
    if (sparkInstances[canvasId]) sparkInstances[canvasId].destroy();
    sparkInstances[canvasId] = new Chart(ctx, {
        type: 'line',
        data: {
            labels: data.map((_, i) => i),
            datasets: [{ data, borderColor: color, borderWidth: 2, pointRadius: 0, fill: true, backgroundColor: color + '26', tension: 0.4 }]
        },
        options: {
            responsive: true, maintainAspectRatio: false, animation: false,
            plugins: { legend: { display: false }, tooltip: { enabled: false } },
            scales: { x: { display: false }, y: { display: false } }
        }
    });
}

function updateStatusCard(last) {
    const cat = classifyBP(last.systolic, last.diastolic);
    const card = document.getElementById('statusCard');
    const label = document.getElementById('statusLabel');
    const desc = document.getElementById('statusDesc');
    const badge = document.getElementById('statusBadge');
    if (!card) return;
    card.style.background = cat.bg;
    card.style.borderColor = cat.color + '40';
    if (label) { label.textContent = categoryLabel(cat, currentLang); label.style.color = cat.color; }
    if (desc) desc.textContent = BP_DESCRIPTIONS[cat.key][currentLang];
    if (badge) {
        badge.style.background = cat.color;
        badge.innerHTML = `<i data-lucide="${cat.icon}"></i>`;
    }
}

function matchesSearch(reading) {
    if (!searchQuery) return true;
    const cat = classifyBP(reading.systolic, reading.diastolic);
    const haystack = [
        reading.date, reading.time, reading.systolic, reading.diastolic, reading.pulse,
        reading.notes, categoryLabel(cat, currentLang), reading.arm, reading.position
    ].join(' ').toLowerCase();
    return haystack.includes(searchQuery);
}

function render() {
    const readings = activeReadings();
    const hasData = readings.length > 0;
    emptyState?.classList.toggle('hidden', hasData);
    dashGrid?.classList.toggle('hidden', !hasData);
    if (!hasData) {
        if (myChart) { myChart.destroy(); myChart = null; }
        icons();
        return;
    }

    const last = readings[readings.length - 1];
    const lastVal = document.getElementById('lastVal');
    if (lastVal) lastVal.textContent = `${last.systolic}/${last.diastolic}`;

    const weekCutoff = Date.now() - 7 * 86400000;
    const week = readings.filter((r) => Date.parse(r.measuredAt) >= weekCutoff);
    const weekSource = week.length ? week : readings;
    const avgSys = Math.round(weekSource.reduce((a, b) => a + Number(b.systolic), 0) / weekSource.length);
    const avgDia = Math.round(weekSource.reduce((a, b) => a + Number(b.diastolic), 0) / weekSource.length);
    const avgVal = document.getElementById('avgVal');
    const avgMeta = document.getElementById('avgMeta');
    if (avgVal) avgVal.textContent = `${avgSys}/${avgDia}`;
    if (avgMeta) avgMeta.textContent = `${weekSource.length} ${currentLang === 'es' ? 'lecturas' : 'readings'}`;

    const lastPulse = [...readings].filter((d) => d.pulse).pop();
    const pulseVal = document.getElementById('pulseVal');
    if (pulseVal) pulseVal.textContent = lastPulse ? lastPulse.pulse : '--';

    renderTrend('trendLast', getTrend(readings, 'systolic'));
    renderTrend('trendAvg', getTrend(readings, 'systolic'));
    renderTrend('trendPulse', getTrend(readings.filter((d) => d.pulse), 'pulse'));

    drawSparkline('sparkline1', readings.slice(-10).map((d) => d.systolic), '#6366f1');
    drawSparkline('sparkline2', readings.slice(-10).map((d) => d.diastolic), '#f43f5e');
    if (lastPulse) drawSparkline('sparkline3', readings.filter((d) => d.pulse).slice(-10).map((d) => d.pulse), '#10b981');

    updateStatusCard(last);
    initChart(readings);

    if (histBody) {
        histBody.innerHTML = '';
        [...readings].reverse().filter(matchesSearch).forEach((entry) => {
            const cat = classifyBP(entry.systolic, entry.diastolic);
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${escapeHtml(formatDate(readingDate(entry)))}</td>
                <td>${escapeHtml(entry.time || '')}</td>
                <td style="font-weight:600">${escapeHtml(entry.systolic)}/${escapeHtml(entry.diastolic)}</td>
                <td><span class="bp-badge" style="background:${cat.bg};color:${cat.color};border:1px solid ${cat.color}40">${escapeHtml(categoryLabel(cat, currentLang))}</span></td>
                <td>${entry.pulse ? `${escapeHtml(entry.pulse)} BPM` : '---'}</td>
                <td style="font-size:0.85rem;opacity:0.8">${escapeHtml(readingMeta(entry))}</td>
                <td><div class="row-actions">
                    <button class="btn-row-action edit" type="button" data-edit="${escapeHtml(entry.clientId)}" aria-label="Modificar"><i data-lucide="edit-2"></i></button>
                    <button class="btn-row-action delete" type="button" data-delete="${escapeHtml(entry.clientId)}" aria-label="Eliminar"><i data-lucide="trash-2"></i></button>
                </div></td>`;
            histBody.appendChild(row);
        });
    }
    icons();
}

function chartPalette(print) {
    const isDark = !print && currentTheme === 'dark';
    return {
        text: print ? '#334155' : (isDark ? '#94a3b8' : '#64748b'),
        grid: print ? 'rgba(15,23,42,0.08)' : (isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)'),
        sys: '#0f766e',
        dia: '#e11d48',
        bar: print ? 'rgba(14,116,144,0.78)' : (isDark ? 'rgba(45,212,191,0.55)' : 'rgba(14,116,144,0.72)'),
        trend: '#d97706',
        target: print ? '#64748b' : (isDark ? '#cbd5e1' : '#64748b')
    };
}

function chartScales(palette) {
    return {
        y: {
            ticks: { color: palette.text, font: { family: 'Outfit' } },
            grid: { color: palette.grid }
        },
        x: {
            ticks: { color: palette.text, font: { family: 'Outfit' }, maxRotation: 0, autoSkip: true, maxTicksLimit: 10 },
            grid: { display: false }
        }
    };
}

function chartLegend(palette) {
    return { labels: { color: palette.text, font: { family: 'Outfit', weight: '600' }, boxWidth: 12 } };
}

function weeklyChartConfig(readings, print = false) {
    const palette = chartPalette(print);
    const filtered = lastNDaysReadings(readings, 7);
    const targetSys = Number(state.profile.targetSys) || 120;
    const targetDia = Number(state.profile.targetDia) || 80;
    const labels = filtered.map((reading) => [formatDate(readingDate(reading)), reading.time || '']);
    return {
        type: 'line',
        data: {
            labels,
            datasets: [
                {
                    label: currentLang === 'en' ? 'Systolic' : 'Sistólica',
                    data: filtered.map((reading) => reading.systolic),
                    borderColor: palette.sys,
                    backgroundColor: 'rgba(15,118,110,0.12)',
                    borderWidth: 3,
                    tension: 0.35,
                    pointRadius: 5,
                    pointHoverRadius: 7,
                    fill: false
                },
                {
                    label: currentLang === 'en' ? 'Diastolic' : 'Diastólica',
                    data: filtered.map((reading) => reading.diastolic),
                    borderColor: palette.dia,
                    backgroundColor: 'rgba(225,29,72,0.10)',
                    borderWidth: 3,
                    tension: 0.35,
                    pointRadius: 5,
                    pointHoverRadius: 7,
                    fill: false
                },
                {
                    label: currentLang === 'en' ? 'Target systolic' : 'Objetivo sistólica',
                    data: filtered.map(() => targetSys),
                    borderColor: palette.sys,
                    borderDash: [6, 5],
                    borderWidth: 2,
                    pointRadius: 0,
                    fill: false,
                    tension: 0
                },
                {
                    label: currentLang === 'en' ? 'Target diastolic' : 'Objetivo diastólica',
                    data: filtered.map(() => targetDia),
                    borderColor: palette.dia,
                    borderDash: [6, 5],
                    borderWidth: 2,
                    pointRadius: 0,
                    fill: false,
                    tension: 0
                }
            ]
        },
        options: {
            responsive: !print,
            maintainAspectRatio: false,
            animation: print ? false : undefined,
            scales: chartScales(palette),
            plugins: { legend: chartLegend(palette) }
        },
        meta: { count: filtered.length, days: 7 }
    };
}

function monthlyChartConfig(readings, print = false) {
    const palette = chartPalette(print);
    const filtered = lastNDaysReadings(readings, 30);
    const days = aggregateByDay(filtered);
    const targetSys = Number(state.profile.targetSys) || 120;
    return {
        type: 'bar',
        data: {
            labels: days.map((day) => formatDate(day.date)),
            datasets: [
                {
                    type: 'bar',
                    label: currentLang === 'en' ? 'Daily range (D–S)' : 'Rango diario (D–S)',
                    data: days.map((day) => [day.avgDia, day.avgSys]),
                    backgroundColor: palette.bar,
                    borderRadius: 6,
                    borderSkipped: false,
                    maxBarThickness: 28
                },
                {
                    type: 'line',
                    label: currentLang === 'en' ? 'Systolic trend' : 'Tendencia sistólica',
                    data: days.map((day) => day.avgSys),
                    borderColor: palette.trend,
                    backgroundColor: palette.trend,
                    borderWidth: 2,
                    tension: 0.25,
                    pointRadius: 3,
                    fill: false
                },
                {
                    type: 'line',
                    label: currentLang === 'en' ? 'Target systolic' : 'Objetivo sistólica',
                    data: days.map(() => targetSys),
                    borderColor: palette.target,
                    borderDash: [5, 4],
                    borderWidth: 2,
                    pointRadius: 0,
                    fill: false,
                    tension: 0
                }
            ]
        },
        options: {
            responsive: !print,
            maintainAspectRatio: false,
            animation: print ? false : undefined,
            scales: chartScales(palette),
            plugins: { legend: chartLegend(palette) }
        },
        meta: { count: filtered.length, days: days.length }
    };
}

function updateChartChrome() {
    const title = document.getElementById('chartTitle');
    const caption = document.getElementById('chartCaption');
    const weekly = chartDays !== 30;
    if (title) {
        title.setAttribute('data-i18n', weekly ? 'weekly_trend' : 'monthly_trend');
        title.textContent = t(weekly ? 'weekly_trend' : 'monthly_trend');
    }
    if (caption) {
        caption.setAttribute('data-i18n', weekly ? 'weekly_caption' : 'monthly_caption');
        caption.textContent = t(weekly ? 'weekly_caption' : 'monthly_caption');
    }
}

function initChart(readings) {
    const ctx = document.getElementById('pressureChart')?.getContext('2d');
    if (!ctx || !window.Chart) return;
    if (myChart) myChart.destroy();
    updateChartChrome();
    const config = chartDays === 30 ? monthlyChartConfig(readings) : weeklyChartConfig(readings);
    myChart = new Chart(ctx, config);
}

const printBackgroundPlugin = {
    id: 'printBackground',
    beforeDraw(chart) {
        const { ctx, width, height } = chart;
        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
    }
};

function renderChartImage(canvas, config) {
    if (!canvas || !window.Chart) return null;
    const chart = new Chart(canvas.getContext('2d'), {
        ...config,
        plugins: [...(config.plugins || []), printBackgroundPlugin]
    });
    const flat = document.createElement('canvas');
    flat.width = canvas.width;
    flat.height = canvas.height;
    const ctx = flat.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, flat.width, flat.height);
    ctx.drawImage(canvas, 0, 0);
    const image = flat.toDataURL('image/jpeg', 0.9);
    chart.destroy();
    return image;
}

function openModal(modal) {
    if (modal) modal.style.display = 'flex';
    icons();
}

function closeModals() {
    [entryModal, settingsModal, reminderModal, accountModal, importModal, exportModal].forEach((modal) => {
        if (modal) modal.style.display = 'none';
    });
}

function fillEntryDateTime(date, time) {
    const stamp = date && time ? { date, time } : stampFromDate(new Date());
    const dateEl = document.getElementById('entryDate');
    const timeEl = document.getElementById('entryTime');
    if (dateEl) dateEl.value = stamp.date;
    if (timeEl) timeEl.value = stamp.time;
}

function resetEntryForm() {
    editingId = null;
    entryForm?.reset();
    fillEntryDateTime();
    document.getElementById('entryClassPreview')?.classList.add('hidden');
    document.getElementById('entryError')?.classList.add('hidden');
    const details = document.getElementById('optionalFields');
    if (details) details.open = false;
    const title = document.getElementById('entryTitle');
    if (title) title.textContent = t('new_entry_title');
}

function openNewEntry() {
    resetEntryForm();
    openModal(entryModal);
}

function openEdit(id) {
    const entry = state.readings.find((r) => r.clientId === id && !r.deleted);
    if (!entry) return;
    editingId = id;
    fillEntryDateTime(readingDate(entry), entry.time || stampFromDate(entry.measuredAt).time);
    document.getElementById('systolic').value = entry.systolic;
    document.getElementById('diastolic').value = entry.diastolic;
    document.getElementById('pulse').value = entry.pulse || '';
    document.getElementById('notes').value = entry.notes || '';
    document.getElementById('arm').value = entry.arm || '';
    document.getElementById('position').value = entry.position || '';
    document.getElementById('medicationTaken').value = entry.medicationTaken === true ? 'si' : entry.medicationTaken === false ? 'no' : '';
    const details = document.getElementById('optionalFields');
    if (details) details.open = !!(entry.arm || entry.position || entry.medicationTaken != null);
    const title = document.getElementById('entryTitle');
    if (title) title.textContent = t('edit_entry_title');
    updatePreview();
    openModal(entryModal);
}

async function deleteReading(id) {
    if (!confirm(t('confirm_delete'))) return;
    const next = state.readings.map((reading) => {
        if (reading.clientId !== id) return reading;
        if (!reading.syncedAt && !syncStatus.session) return null;
        return { ...reading, deleted: true, dirty: true, updatedAt: new Date().toISOString() };
    }).filter(Boolean);
    await commit(next, state.profile);
    toast(currentLang === 'en' ? 'Measurement deleted' : 'Medición eliminada');
}

function updatePreview() {
    const s = parseInt(document.getElementById('systolic')?.value, 10);
    const d = parseInt(document.getElementById('diastolic')?.value, 10);
    const previewEl = document.getElementById('entryClassPreview');
    if (s > 0 && d > 0 && previewEl) {
        const cat = classifyBP(s, d);
        previewEl.innerHTML = `<span style="color:${cat.color}">● ${escapeHtml(categoryLabel(cat, currentLang))}</span> — ${escapeHtml(BP_DESCRIPTIONS[cat.key][currentLang])}`;
        previewEl.classList.remove('hidden');
    } else if (previewEl) previewEl.classList.add('hidden');
}

function downloadText(filename, text, type) {
    const blob = new Blob([text], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportJson() {
    const backup = buildBackup(state.profile, state.readings);
    downloadText(`PresionApp-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(backup, null, 2), 'application/json');
    toast(currentLang === 'en' ? 'Backup downloaded' : 'Backup descargado');
}

function importResultToast(imported) {
    const msg = currentLang === 'en'
        ? `Imported ${imported.added}. Skipped ${imported.skipped} duplicates.`
        : `Importadas ${imported.added}. Se omitieron ${imported.skipped} duplicadas.`;
    toast(msg);
}

async function importJsonFile(file) {
    try {
        const text = await file.text();
        const data = parseBackup(JSON.parse(text));
        const imported = importReadings(state.readings, data.readings);
        const merged = mergeImportedProfile(state.profile, data.profile);
        await commit(imported.readings, merged.profile);
        importResultToast(imported);
        if (importModal) importModal.style.display = 'none';
    } catch {
        alert(currentLang === 'en' ? 'That file is not a valid PresionApp backup.' : 'Ese archivo no es un backup válido de PresionApp.');
    }
}

async function importCsvFile(file) {
    try {
        const text = await file.text();
        const imported = importCsvReadings(state.readings, text);
        await commit(imported.readings, state.profile);
        importResultToast(imported);
        if (importModal) importModal.style.display = 'none';
    } catch {
        alert(currentLang === 'en' ? 'That file is not a valid CSV of readings.' : 'Ese archivo no es un CSV válido de mediciones.');
    }
}

function csvForRange(from, to) {
    const readings = summarizeReadings(activeReadings(), from, to).inRange;
    return readingsToCsv(readings, currentLang);
}

function exportCsv(from, to) {
    const csv = '\uFEFF' + csvForRange(from || '', to || '');
    downloadText(`PresionApp-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv;charset=utf-8');
    toast(currentLang === 'en' ? 'CSV downloaded' : 'CSV descargado');
}

async function shareCsv() {
    const csv = csvForRange('', '');
    const file = new File([csv], 'PresionApp.csv', { type: 'text/csv' });
    try {
        if (navigator.canShare?.({ files: [file] })) {
            await navigator.share({ files: [file], title: 'PresionApp', text: currentLang === 'en' ? 'Blood pressure readings' : 'Mediciones de presión arterial' });
            return;
        }
        if (navigator.share) {
            await navigator.share({ title: 'PresionApp', text: csv.slice(0, 1500) });
            return;
        }
    } catch (error) {
        if (error?.name === 'AbortError') return;
    }
    exportCsv();
}

function fillPdfDates() {
    const readings = activeReadings();
    const dates = readings.map(readingDate).filter(Boolean).sort();
    const from = document.getElementById('pdfFrom');
    const to = document.getElementById('pdfTo');
    if (from) from.value = dates[0] || new Date().toISOString().slice(0, 10);
    if (to) to.value = dates[dates.length - 1] || new Date().toISOString().slice(0, 10);
    renderPdfSummary();
}

function renderPdfSummary() {
    const box = document.getElementById('pdfSummary');
    if (!box) return;
    const from = document.getElementById('pdfFrom')?.value || '';
    const to = document.getElementById('pdfTo')?.value || '';
    const summary = summarizeReadings(activeReadings(), from, to);
    const morning = summary.morning
        ? `${summary.morning.systolic}/${summary.morning.diastolic} (${summary.morning.count})`
        : (currentLang === 'en' ? 'no readings' : 'sin tomas');
    const night = summary.night
        ? `${summary.night.systolic}/${summary.night.diastolic} (${summary.night.count})`
        : (currentLang === 'en' ? 'no readings' : 'sin tomas');
    const counts = BP_CATEGORIES
        .filter((cat) => summary.counts[cat.key])
        .map((cat) => `${categoryLabel(cat, currentLang)}: ${summary.counts[cat.key]}`)
        .join(' · ') || (currentLang === 'en' ? 'No readings in this range' : 'No hay tomas en este período');
    box.innerHTML = `
        <p><strong>${currentLang === 'en' ? 'Readings' : 'Tomas'}:</strong> ${summary.total}</p>
        <p><strong>${currentLang === 'en' ? 'Morning average (05:00–11:59)' : 'Promedio mañana (05:00–11:59)'}:</strong> ${morning}</p>
        <p><strong>${currentLang === 'en' ? 'Night average (18:00–23:59)' : 'Promedio noche (18:00–23:59)'}:</strong> ${night}</p>
        <p><strong>${currentLang === 'en' ? 'By category' : 'Por categoría'}:</strong> ${escapeHtml(counts)}</p>`;
}

function ensurePdfSpace(doc, y, needed) {
    const pageHeight = doc.internal.pageSize.getHeight();
    if (y + needed > pageHeight - 12) {
        doc.addPage();
        return 16;
    }
    return y;
}

function addPdfChart(doc, title, image, note, y) {
    const pageWidth = doc.internal.pageSize.getWidth();
    const chartHeight = 78;
    let cursor = ensurePdfSpace(doc, y, note ? 18 : chartHeight + 16);
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(title, 12, cursor);
    cursor += 6;
    if (note) {
        doc.setFontSize(10);
        doc.setTextColor(71, 85, 105);
        doc.text(note, 12, cursor + 4);
        return cursor + 14;
    }
    doc.addImage(image, 'JPEG', 12, cursor, pageWidth - 24, chartHeight);
    return cursor + chartHeight + 10;
}

async function generatePdf() {
    if (!window.jspdf?.jsPDF) {
        alert(currentLang === 'en' ? 'The PDF library did not load.' : 'No se pudo cargar la librería de PDF.');
        return;
    }
    const from = document.getElementById('pdfFrom')?.value || '';
    const to = document.getElementById('pdfTo')?.value || '';
    const readings = activeReadings();
    const summary = summarizeReadings(readings, from, to);
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const name = state.profile.displayName || (currentLang === 'en' ? 'Patient' : 'Paciente');
    doc.setFontSize(16);
    doc.text('PresionApp — Informe de presión arterial', 12, 14);
    doc.setFontSize(10);
    doc.text(`Paciente: ${name} | Edad: ${state.profile.age || '-'} | Medicación: ${state.profile.medication === 'si' ? 'Sí' : 'No'}`, 12, 21);
    doc.text(`Objetivo: ${state.profile.targetSys}/${state.profile.targetDia} mmHg | Período: ${from || '-'} a ${to || '-'} | Tomas: ${summary.total}`, 12, 27);
    const morning = summary.morning ? `${summary.morning.systolic}/${summary.morning.diastolic} (n=${summary.morning.count})` : 'sin tomas';
    const night = summary.night ? `${summary.night.systolic}/${summary.night.diastolic} (n=${summary.night.count})` : 'sin tomas';
    doc.text(`Promedio mañana (05:00-11:59): ${morning}    Promedio noche (18:00-23:59): ${night}`, 12, 33);
    const counts = BP_CATEGORIES.map((cat) => `${cat.label}: ${summary.counts[cat.key] || 0}`).join('   ');
    doc.text(counts, 12, 39);
    const body = summary.inRange.map((d) => {
        const cat = classifyBP(d.systolic, d.diastolic);
        return [
            formatDate(readingDate(d)),
            d.time || '',
            `${d.systolic}/${d.diastolic}`,
            cat.label,
            d.pulse || '-',
            ARM_LABELS.es[d.arm] || '-',
            POS_LABELS.es[d.position] || '-',
            d.medicationTaken === true ? 'Sí' : d.medicationTaken === false ? 'No' : '-',
            d.notes || ''
        ];
    });
    if (typeof doc.autoTable === 'function') {
        doc.autoTable({
            startY: 44,
            head: [['Fecha', 'Hora', 'mmHg', 'Estado', 'Pulso', 'Brazo', 'Posición', 'Medicación', 'Notas']],
            body,
            styles: { fontSize: 8 }
        });
    }
    let cursor = (doc.lastAutoTable?.finalY || 50) + 12;
    const weekly = weeklyChartConfig(readings, true);
    const monthly = monthlyChartConfig(readings, true);
    const weeklyCanvas = document.getElementById('pdfWeeklyChart');
    const monthlyCanvas = document.getElementById('pdfMonthlyChart');
    const weeklyNote = weekly.meta.count
        ? ''
        : (currentLang === 'en' ? 'Not enough readings in the last 7 days to draw the weekly chart.' : 'No hay suficientes tomas en los últimos 7 días para el gráfico semanal.');
    const monthlyNote = monthly.meta.count
        ? ''
        : (currentLang === 'en' ? 'Not enough readings in the last 30 days to draw the monthly chart.' : 'No hay suficientes tomas en los últimos 30 días para el gráfico mensual.');
    const weeklyImage = weeklyNote ? null : renderChartImage(weeklyCanvas, weekly);
    const monthlyImage = monthlyNote ? null : renderChartImage(monthlyCanvas, monthly);
    cursor = addPdfChart(doc, currentLang === 'en' ? 'Weekly chart (last 7 days)' : 'Gráfico semanal (últimos 7 días)', weeklyImage, weeklyNote, cursor);
    cursor = addPdfChart(doc, currentLang === 'en' ? 'Monthly chart (last 30 days)' : 'Gráfico mensual (últimos 30 días)', monthlyImage, monthlyNote, cursor);
    cursor = ensurePdfSpace(doc, cursor, 10);
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text('Informe generado por el paciente. No reemplaza una evaluación médica.', 12, cursor);
    doc.save('Informe_PresionApp.pdf');
    toast(currentLang === 'en' ? 'PDF downloaded' : 'PDF descargado');
}

function openExportModal() {
    document.getElementById('exportPdfPanel')?.classList.add('hidden');
    document.querySelectorAll('#exportModal .format-card').forEach((card) => card.classList.remove('active'));
    const shareBtn = document.getElementById('shareCsvBtn');
    if (shareBtn) shareBtn.classList.toggle('hidden', !(navigator.share || navigator.canShare));
    openModal(exportModal);
}

function scheduleReminder(timeStr, idx) {
    if (reminderTimers[idx]) clearInterval(reminderTimers[idx]);
    if (!timeStr) return;
    reminderTimers[idx] = setInterval(() => {
        const now = new Date();
        const [h, m] = timeStr.split(':').map(Number);
        if (now.getHours() === h && now.getMinutes() === m && Notification.permission === 'granted') {
            try {
                new Notification('PresionApp — Hora de medir', {
                    body: 'Recordatorio: tomá tu medición de presión arterial.',
                    icon: './icons/icon-192.png'
                });
            } catch { /* el navegador puede bloquear la notificación */ }
        }
    }, 60000);
}

function initReminders() {
    const times = state.profile.reminderSettings?.times || [];
    const r1 = document.getElementById('reminder1Input');
    const r2 = document.getElementById('reminder2Input');
    if (r1) r1.value = times[0] || '';
    if (r2) r2.value = times[1] || '';
    scheduleReminder(times[0], 1);
    scheduleReminder(times[1], 2);
}

async function saveReminders() {
    const r1 = document.getElementById('reminder1Input')?.value || '';
    const r2 = document.getElementById('reminder2Input')?.value || '';
    if ('Notification' in window && Notification.permission === 'default') {
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') {
            document.getElementById('reminderPermissionWarning')?.classList.remove('hidden');
            return;
        }
    }
    if ('Notification' in window && Notification.permission === 'denied') {
        document.getElementById('reminderPermissionWarning')?.classList.remove('hidden');
        return;
    }
    const times = [r1, r2].filter(Boolean);
    const profile = touchProfile({
        ...state.profile,
        reminderSettings: { times, onboardingDone: !!state.profile.onboardingDone }
    });
    safeStorage.set('pa_reminder1', r1);
    safeStorage.set('pa_reminder2', r2);
    if (!r1) safeStorage.remove('pa_reminder1');
    if (!r2) safeStorage.remove('pa_reminder2');
    scheduleReminder(r1, 1);
    scheduleReminder(r2, 2);
    if (reminderModal) reminderModal.style.display = 'none';
    await commit(state.readings, profile);
    toast('Recordatorios guardados');
}

function fillSettings() {
    const profile = state.profile;
    const set = (id, value) => { const el = document.getElementById(id); if (el) el.value = value ?? ''; };
    set('settingsName', profile.displayName || '');
    set('settingsAge', profile.age || '');
    set('settingsMedication', profile.medication === 'si' ? 'si' : 'no');
    set('settingsTargetSys', profile.targetSys || 120);
    set('settingsTargetDia', profile.targetDia || 80);
    applyAvatar(avatarSrc());
}

function showAccountError(message) {
    const box = document.getElementById('accountError');
    if (!box) return;
    box.textContent = message || '';
    box.classList.toggle('hidden', !message);
}

function openAccount() {
    showAccountError(syncStatus.lastError || '');
    renderSyncStatus();
    openModal(accountModal);
}

function bindOnboarding() {
    document.querySelectorAll('#onboardingModal .toggle-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('#onboardingModal .toggle-btn').forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
        });
    });
    document.getElementById('onboardingNext')?.addEventListener('click', () => {
        const age = parseInt(document.getElementById('ob_age')?.value, 10);
        state.profile.age = Number.isFinite(age) ? age : null;
        state.profile.medication = document.querySelector('#onboardingModal .toggle-btn.active')?.dataset.val || 'no';
        state.profile.displayName = document.getElementById('ob_name')?.value.trim() || state.profile.displayName;
        document.getElementById('step1')?.classList.add('hidden');
        document.getElementById('step2')?.classList.remove('hidden');
        icons();
    });
    document.getElementById('onboardingFinish')?.addEventListener('click', async () => {
        const targetSys = parseInt(document.getElementById('ob_targetSys')?.value, 10) || 120;
        const targetDia = parseInt(document.getElementById('ob_targetDia')?.value, 10) || 80;
        const reminderTime = document.getElementById('ob_reminderTime')?.value || '';
        const times = reminderTime ? [reminderTime] : (state.profile.reminderSettings?.times || []);
        const profile = touchProfile({
            ...state.profile,
            targetSys,
            targetDia,
            onboardingDone: true,
            reminderSettings: { times, onboardingDone: true }
        });
        if (onboardModal) onboardModal.style.display = 'none';
        await commit(state.readings, profile);
        initReminders();
        toast('Perfil configurado');
    });
    document.getElementById('onboardingSkip')?.addEventListener('click', async () => {
        const profile = touchProfile({
            ...state.profile,
            onboardingDone: true,
            reminderSettings: { ...(state.profile.reminderSettings || { times: [] }), onboardingDone: true }
        });
        if (onboardModal) onboardModal.style.display = 'none';
        await commit(state.readings, profile);
    });
}

function bindEvents() {
    const openSettings = (event) => {
        event?.preventDefault();
        fillSettings();
        openModal(settingsModal);
    };
    document.getElementById('settingsBtn')?.addEventListener('click', openSettings);
    document.getElementById('mobileSettingsBtn')?.addEventListener('click', openSettings);

    document.getElementById('saveProfileBtn')?.addEventListener('click', async () => {
        const ageRaw = document.getElementById('settingsAge')?.value;
        const age = ageRaw ? parseInt(ageRaw, 10) : null;
        const profile = touchProfile({
            ...state.profile,
            displayName: document.getElementById('settingsName')?.value.trim() || '',
            age: Number.isFinite(age) ? age : null,
            medication: document.getElementById('settingsMedication')?.value === 'si' ? 'si' : 'no',
            targetSys: parseInt(document.getElementById('settingsTargetSys')?.value, 10) || 120,
            targetDia: parseInt(document.getElementById('settingsTargetDia')?.value, 10) || 80
        });
        await commit(state.readings, profile);
        toast('Perfil guardado');
    });

    document.getElementById('reminderBtn')?.addEventListener('click', () => {
        initReminders();
        openModal(reminderModal);
    });
    document.getElementById('saveRemindersBtn')?.addEventListener('click', () => { saveReminders(); });
    document.getElementById('clearRemindersBtn')?.addEventListener('click', async () => {
        const profile = touchProfile({
            ...state.profile,
            reminderSettings: { times: [], onboardingDone: !!state.profile.onboardingDone }
        });
        safeStorage.remove('pa_reminder1');
        safeStorage.remove('pa_reminder2');
        scheduleReminder('', 1);
        scheduleReminder('', 2);
        if (reminderModal) reminderModal.style.display = 'none';
        await commit(state.readings, profile);
        toast('Recordatorios borrados');
    });

    document.getElementById('photoInput')?.addEventListener('change', (event) => {
        const file = event.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            safeStorage.set('pa_avatar', String(reader.result));
            applyAvatar(String(reader.result));
        };
        reader.readAsDataURL(file);
    });

    const grid = document.getElementById('avatarGrid');
    if (grid) {
        grid.innerHTML = AVATAR_COLORS.map((color) => `<button type="button" class="avatar-option" data-avatar="${avatarDataUri(color)}" style="background:${color}" aria-label="Avatar"></button>`).join('');
        grid.addEventListener('click', (event) => {
            const btn = event.target.closest('[data-avatar]');
            if (!btn) return;
            safeStorage.set('pa_avatar', btn.dataset.avatar);
            applyAvatar(btn.dataset.avatar);
        });
    }

    themeToggle?.addEventListener('click', async () => {
        const theme = currentTheme === 'light' ? 'dark' : 'light';
        await commit(state.readings, touchProfile({ ...state.profile, theme }));
    });

    langSelect?.addEventListener('change', async (event) => {
        const language = event.target.value === 'en' ? 'en' : 'es';
        await commit(state.readings, touchProfile({ ...state.profile, language }));
    });

    sidebarToggle?.addEventListener('click', () => {
        sidebar?.classList.toggle('collapsed');
        if (myChart) setTimeout(() => myChart.resize(), 400);
    });

    document.querySelectorAll('.chart-filters button').forEach((btn) => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.chart-filters button').forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            chartDays = parseInt(btn.dataset.days, 10) || 7;
            updateChartChrome();
            render();
        });
    });

    document.getElementById('searchInput')?.addEventListener('input', (event) => {
        searchQuery = event.target.value.trim().toLowerCase();
        render();
    });
    document.getElementById('viewAllBtn')?.addEventListener('click', () => {
        searchQuery = '';
        const input = document.getElementById('searchInput');
        if (input) input.value = '';
        render();
        document.getElementById('history')?.scrollIntoView({ behavior: 'smooth' });
    });

    document.getElementById('systolic')?.addEventListener('input', updatePreview);
    document.getElementById('diastolic')?.addEventListener('input', updatePreview);

    document.getElementById('newEntryBtn')?.addEventListener('click', openNewEntry);
    document.getElementById('emptyNewBtn')?.addEventListener('click', openNewEntry);

    histBody?.addEventListener('click', (event) => {
        const edit = event.target.closest('[data-edit]');
        const del = event.target.closest('[data-delete]');
        if (edit) openEdit(edit.dataset.edit);
        if (del) deleteReading(del.dataset.delete);
    });

    entryForm?.addEventListener('submit', async (event) => {
        event.preventDefault();
        const submitBtn = entryForm.querySelector('[type="submit"]');
        const errorBox = document.getElementById('entryError');
        const systolic = parseInt(document.getElementById('systolic').value, 10);
        const diastolic = parseInt(document.getElementById('diastolic').value, 10);
        const pulseRaw = document.getElementById('pulse').value;
        const pulse = pulseRaw ? parseInt(pulseRaw, 10) : null;
        if (!(systolic >= 40 && systolic <= 300 && diastolic >= 20 && diastolic <= 200)) {
            if (errorBox) {
                errorBox.textContent = 'Revisá los valores: sistólica 40–300 y diastólica 20–200.';
                errorBox.classList.remove('hidden');
            }
            return;
        }
        if (pulse != null && !(pulse >= 20 && pulse <= 250)) {
            if (errorBox) {
                errorBox.textContent = 'El pulso debe estar entre 20 y 250.';
                errorBox.classList.remove('hidden');
            }
            return;
        }
        const stamp = stampFromLocalDateTime(
            document.getElementById('entryDate')?.value,
            document.getElementById('entryTime')?.value
        );
        if (!stamp) {
            if (errorBox) {
                errorBox.textContent = currentLang === 'en' ? 'Enter a valid date and time.' : 'Ingresá una fecha y una hora válidas.';
                errorBox.classList.remove('hidden');
            }
            return;
        }
        if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = t('saving'); }
        const safety = setTimeout(() => { if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = t('save_entry'); } }, 8000);
        try {
            const medRaw = document.getElementById('medicationTaken').value;
            const fields = {
                systolic,
                diastolic,
                pulse,
                notes: document.getElementById('notes').value.trim(),
                arm: document.getElementById('arm').value || null,
                position: document.getElementById('position').value || null,
                medicationTaken: medRaw === 'si' ? true : medRaw === 'no' ? false : null,
                updatedAt: new Date().toISOString(),
                dirty: true
            };
            let next;
            if (editingId) {
                next = state.readings.map((reading) => {
                    if (reading.clientId !== editingId) return reading;
                    const dated = applyReadingDateTime({ ...reading, ...fields, deleted: false }, stamp.date, stamp.time);
                    return dated || { ...reading, ...fields, ...stamp, deleted: false };
                });
            } else {
                next = [...state.readings, {
                    clientId: newClientId(),
                    ...stamp,
                    tags: [],
                    syncedAt: null,
                    deleted: false,
                    ...fields
                }];
            }
            await commit(next, state.profile);
            entryModal.style.display = 'none';
            resetEntryForm();
            toast(currentLang === 'en' ? 'Measurement saved' : 'Medición guardada');
        } catch {
            if (errorBox) {
                errorBox.textContent = 'No se pudo guardar en este dispositivo.';
                errorBox.classList.remove('hidden');
            }
        } finally {
            clearTimeout(safety);
            if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = t('save_entry'); }
        }
    });

    document.getElementById('importBtn')?.addEventListener('click', () => openModal(importModal));
    document.getElementById('exportBtn')?.addEventListener('click', openExportModal);
    document.getElementById('importJsonChoice')?.addEventListener('click', () => document.getElementById('importJsonInput')?.click());
    document.getElementById('importCsvChoice')?.addEventListener('click', () => document.getElementById('importCsvInput')?.click());
    document.getElementById('importJsonInput')?.addEventListener('change', (event) => {
        const file = event.target.files?.[0];
        if (file) importJsonFile(file);
        event.target.value = '';
    });
    document.getElementById('importCsvInput')?.addEventListener('change', (event) => {
        const file = event.target.files?.[0];
        if (file) importCsvFile(file);
        event.target.value = '';
    });
    document.getElementById('exportJsonChoice')?.addEventListener('click', () => {
        exportJson();
        if (exportModal) exportModal.style.display = 'none';
    });
    document.getElementById('exportCsvChoice')?.addEventListener('click', () => {
        exportCsv();
        const shareBtn = document.getElementById('shareCsvBtn');
        if (shareBtn && (navigator.share || navigator.canShare)) shareBtn.classList.remove('hidden');
    });
    document.getElementById('shareCsvBtn')?.addEventListener('click', () => { shareCsv(); });
    document.getElementById('exportPdfChoice')?.addEventListener('click', () => {
        document.querySelectorAll('#exportModal .format-card').forEach((card) => card.classList.remove('active'));
        document.getElementById('exportPdfChoice')?.classList.add('active');
        document.getElementById('exportPdfPanel')?.classList.remove('hidden');
        fillPdfDates();
    });
    document.getElementById('pdfFrom')?.addEventListener('change', renderPdfSummary);
    document.getElementById('pdfTo')?.addEventListener('change', renderPdfSummary);
    document.getElementById('generatePdfBtn')?.addEventListener('click', () => { generatePdf(); });

    document.getElementById('cloudBtn')?.addEventListener('click', openAccount);
    document.getElementById('mobileAccountBtn')?.addEventListener('click', (event) => { event.preventDefault(); openAccount(); });
    document.getElementById('accountBtn')?.addEventListener('click', async () => {
        if (!syncStatus.session) { openAccount(); return; }
        await signOutLocal();
    });

    document.getElementById('googleLoginBtn')?.addEventListener('click', async () => {
        const btn = document.getElementById('googleLoginBtn');
        const text = document.getElementById('googleBtnText');
        const spinner = document.getElementById('googleBtnSpinner');
        if (btn) btn.disabled = true;
        if (text) text.textContent = 'Conectando...';
        spinner?.classList.remove('hidden');
        const safety = setTimeout(() => {
            if (btn) btn.disabled = false;
            if (text) text.textContent = 'Entrar con Google';
            spinner?.classList.add('hidden');
        }, 15000);
        try {
            await sync.signInGoogle();
        } catch (error) {
            clearTimeout(safety);
            if (btn) btn.disabled = false;
            if (text) text.textContent = 'Entrar con Google';
            spinner?.classList.add('hidden');
            showAccountError(error.message || 'No se pudo iniciar sesión con Google.');
        }
    });

    document.getElementById('magicForm')?.addEventListener('submit', async (event) => {
        event.preventDefault();
        const email = document.getElementById('magicEmail')?.value.trim();
        const status = document.getElementById('magicStatus');
        const btn = document.getElementById('magicSubmitBtn');
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            showAccountError('Ingresá un email válido.');
            return;
        }
        if (btn) btn.disabled = true;
        const safety = setTimeout(() => { if (btn) btn.disabled = false; }, 12000);
        try {
            await sync.signInEmail(email);
            showAccountError('');
            if (status) status.textContent = 'Te enviamos un enlace. Abrilo en este mismo navegador.';
        } catch (error) {
            showAccountError(error.message || 'No se pudo enviar el enlace.');
        } finally {
            clearTimeout(safety);
            if (btn) btn.disabled = false;
        }
    });

    document.getElementById('syncNowBtn')?.addEventListener('click', () => { sync.syncNow(); });
    document.getElementById('signOutBtn')?.addEventListener('click', () => { signOutLocal(); });

    document.getElementById('installBtn')?.addEventListener('click', async () => {
        if (!deferredInstall) return;
        deferredInstall.prompt();
        await deferredInstall.userChoice;
        deferredInstall = null;
        document.getElementById('installBtn')?.classList.add('hidden');
    });

    window.addEventListener('beforeinstallprompt', (event) => {
        event.preventDefault();
        deferredInstall = event;
        document.getElementById('installBtn')?.classList.remove('hidden');
    });

    const resizeCharts = () => {
        if (myChart) myChart.resize();
        Object.values(sparkInstances).forEach((chart) => chart?.resize());
    };
    window.addEventListener('resize', () => {
        resizeCharts();
        requestAnimationFrame(resizeCharts);
    });

    window.addEventListener('click', (event) => {
        if (event.target.closest('.close-modal') || [entryModal, settingsModal, reminderModal, accountModal, importModal, exportModal].includes(event.target)) {
            closeModals();
        }
    });

    bindOnboarding();
}

async function signOutLocal() {
    const ok = confirm('Vas a cerrar la sesión en la nube. Tus mediciones siguen guardadas en este dispositivo.');
    if (!ok) return;
    try {
        await sync.signOut();
        toast('Sesión cerrada. Los datos siguen en este dispositivo.');
    } catch (error) {
        toast(error.message || 'No se pudo cerrar la sesión.');
    }
}

const sync = createSyncController({
    getState: () => state,
    getRev: () => rev,
    setState: async (readings, profile) => {
        state.readings = sortReadings(readings);
        state.profile = { ...defaultProfile(), ...profile };
        await persist();
        applyProfileChrome();
        initReminders();
        render();
    },
    onStatus: (status) => {
        syncStatus = status;
        renderSyncStatus();
    }
});

async function boot() {
    hideOverlay();
    document.documentElement.setAttribute('data-theme', currentTheme);
    bindEvents();
    applyTranslations();
    applyAvatar(avatarSrc());
    icons();

    try {
        const loaded = await loadState();
        state.readings = loaded.readings;
        state.profile = migrateLegacy(loaded.profile);
        applyProfileChrome();
        render();
        if (!state.profile.onboardingDone) openModal(onboardModal);
        initReminders();
        await persist();
    } catch {
        render();
        toast('No se pudo leer el almacenamiento local. Podés seguir usando la app en esta sesión.');
    }

    requestPersistentStorage();
    sync.init();

    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
}

boot();
setTimeout(hideOverlay, 1500);
