// PresionAPP v2 — 100% Local (IndexedDB) + PWA
// No Firebase. Datos solo en el dispositivo.

const DB_NAME = 'PresionAPP';
const DB_VERSION = 1;
const STORE_MEASUREMENTS = 'measurements';
const STORE_PROFILE = 'profile';

let db = null;
let pressureData = [];
let userProfile = { name: '', age: null, targetSys: 120, targetDia: 80, onboardingDone: false };
let currentLang = localStorage.getItem('lang') || 'es';
let currentTheme = localStorage.getItem('theme') || 'light';
let chartDays = 7;
let myChart = null;
let editingId = null;
const DEFAULT_AVATAR = "https://api.dicebear.com/7.x/avataaars/svg?seed=Felix";

// ========== IndexedDB ==========
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = e => {
      const d = e.target.result;
      if (!d.objectStoreNames.contains(STORE_MEASUREMENTS)) {
        d.createObjectStore(STORE_MEASUREMENTS, { keyPath: 'id', autoIncrement: true });
      }
      if (!d.objectStoreNames.contains(STORE_PROFILE)) {
        d.createObjectStore(STORE_PROFILE, { keyPath: 'id' });
      }
    };
    req.onsuccess = e => { db = e.target.result; resolve(db); };
    req.onerror = e => reject(e);
  });
}

async function getAllMeasurements() {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MEASUREMENTS, 'readonly');
    const store = tx.objectStore(STORE_MEASUREMENTS);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result.sort((a,b) => (a.timestamp||0) - (b.timestamp||0)));
    req.onerror = reject;
  });
}

async function addMeasurement(data) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MEASUREMENTS, 'readwrite');
    const store = tx.objectStore(STORE_MEASUREMENTS);
    const item = { ...data, timestamp: Date.now(), id: data.id || undefined };
    const req = store.add(item);
    req.onsuccess = () => resolve(req.result);
    req.onerror = reject;
  });
}

async function updateMeasurement(id, data) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MEASUREMENTS, 'readwrite');
    const store = tx.objectStore(STORE_MEASUREMENTS);
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      const existing = getReq.result || {};
      const updated = { ...existing, ...data, id };
      store.put(updated);
      resolve();
    };
    getReq.onerror = reject;
  });
}

async function deleteMeasurement(id) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_MEASUREMENTS, 'readwrite');
    const req = tx.objectStore(STORE_MEASUREMENTS).delete(id);
    req.onsuccess = resolve;
    req.onerror = reject;
  });
}

async function loadProfile() {
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_PROFILE, 'readonly');
    const req = tx.objectStore(STORE_PROFILE).get('main');
    req.onsuccess = () => {
      if (req.result) userProfile = { ...userProfile, ...req.result };
      resolve(userProfile);
    };
    req.onerror = () => resolve(userProfile);
  });
}

async function saveProfile(data) {
  userProfile = { ...userProfile, ...data };
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PROFILE, 'readwrite');
    const req = tx.objectStore(STORE_PROFILE).put({ ...userProfile, id: 'main' });
    req.onsuccess = resolve;
    req.onerror = reject;
  });
}

// ========== Clasificación ==========
const BP_CATEGORIES = [
  { key: 'optimal', label: 'Óptima', labelEn: 'Optimal', color: '#10b981', bg: 'rgba(16,185,129,0.12)', minSys: 0, maxSys: 120, minDia: 0, maxDia: 80 },
  { key: 'normal', label: 'Normal', labelEn: 'Normal', color: '#22c55e', bg: 'rgba(34,197,94,0.12)', minSys: 120, maxSys: 130, minDia: 80, maxDia: 85 },
  { key: 'high_normal', label: 'Normal-Alta', labelEn: 'High Normal', color: '#f59e0b', bg: 'rgba(245,158,11,0.12)', minSys: 130, maxSys: 140, minDia: 85, maxDia: 90 },
  { key: 'hyp1', label: 'Hipertensión I', labelEn: 'Hypertension I', color: '#f97316', bg: 'rgba(249,115,22,0.12)', minSys: 140, maxSys: 160, minDia: 90, maxDia: 100 },
  { key: 'hyp2', label: 'Hipertensión II', labelEn: 'Hypertension II', color: '#ef4444', bg: 'rgba(239,68,68,0.12)', minSys: 160, maxSys: 180, minDia: 100, maxDia: 110 },
  { key: 'hyp3', label: 'Hipertensión III', labelEn: 'Hypertension III', color: '#991b1b', bg: 'rgba(153,27,27,0.12)', minSys: 180, maxSys: 999, minDia: 110, maxDia: 999 },
  { key: 'low', label: 'Hipotensión', labelEn: 'Low', color: '#6366f1', bg: 'rgba(99,102,241,0.12)', minSys: 0, maxSys: 90, minDia: 0, maxDia: 60 }
];

function classifyBP(sys, dia) {
  if (sys < 90 || dia < 60) return BP_CATEGORIES.find(c => c.key === 'low');
  if (sys >= 180 || dia >= 110) return BP_CATEGORIES.find(c => c.key === 'hyp3');
  if (sys >= 160 || dia >= 100) return BP_CATEGORIES.find(c => c.key === 'hyp2');
  if (sys >= 140 || dia >= 90) return BP_CATEGORIES.find(c => c.key === 'hyp1');
  if (sys >= 130 || dia >= 85) return BP_CATEGORIES.find(c => c.key === 'high_normal');
  if (sys >= 120 || dia >= 80) return BP_CATEGORIES.find(c => c.key === 'normal');
  return BP_CATEGORIES.find(c => c.key === 'optimal');
}

const BP_DESCRIPTIONS = {
  optimal: { es: 'Excelente. Tu presión está en el rango ideal.', en: 'Excellent. Ideal range.' },
  normal: { es: 'Bien. Dentro del rango normal.', en: 'Good. Normal range.' },
  high_normal: { es: 'Atención. Ligeramente elevada.', en: 'Watch out. Slightly elevated.' },
  hyp1: { es: 'Consultá a tu médico. Hipertensión leve.', en: 'Consult your doctor. Mild hypertension.' },
  hyp2: { es: 'Importante. Hipertensión moderada.', en: 'Important. Moderate hypertension.' },
  hyp3: { es: '⚠️ Urgente. Hipertensión severa.', en: '⚠️ Urgent. Severe hypertension.' },
  low: { es: 'Presión baja. Hidratate y consultá si persiste.', en: 'Low blood pressure. Stay hydrated.' }
};

// ========== UI Helpers ==========
function showSync(msg, autoHide = false) {
  const el = document.getElementById('syncIndicator');
  if (!el) return;
  el.textContent = msg;
  el.style.opacity = '1';
  if (autoHide) setTimeout(() => el.style.opacity = '0', 2500);
}

function formatDate(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  return `${String(d.getDate()).padStart(2,'0')}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getFullYear()).slice(-2)}`;
}

function formatTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
}

// ========== Main App ==========
async function init() {
  await openDB();
  await loadProfile();
  pressureData = await getAllMeasurements();

  // Register SW
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(console.warn);
  }

  document.documentElement.setAttribute('data-theme', currentTheme);
  bindEvents();
  if (window.lucide) lucide.createIcons();

  const hasUser = userProfile.name || localStorage.getItem('pa_local_user');
  if (hasUser) {
    if (!userProfile.name) userProfile.name = localStorage.getItem('pa_local_user');
    showApp();
  } else {
    document.getElementById('authScreen').classList.remove('hidden');
  }

  document.getElementById('loadingOverlay')?.classList.add('fade-out');
  setTimeout(() => document.getElementById('loadingOverlay').style.display = 'none', 500);
}

function showApp() {
  document.getElementById('authScreen').classList.add('hidden');
  document.getElementById('appMain').classList.remove('hidden');
  document.getElementById('userNameDisplay').textContent = userProfile.name || 'Usuario';
  const avatar = localStorage.getItem('pa_avatar') || DEFAULT_AVATAR;
  document.getElementById('userAvatar').src = avatar;
  document.getElementById('settingsAvatarPreview').src = avatar;
  if (!userProfile.onboardingDone) {
    document.getElementById('onboardingModal').style.display = 'flex';
  }
  updateUI();
  initChart();
  checkHighReadings();
}

function bindEvents() {
  // Auth local
  document.getElementById('authForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const name = document.getElementById('usernameInput').value.trim();
    if (!name) return;
    await saveProfile({ name });
    localStorage.setItem('pa_local_user', name);
    showApp();
  });

  document.getElementById('logoutBtn')?.addEventListener('click', () => {
    if (confirm('¿Cerrar sesión local? Los datos quedan en este dispositivo.')) {
      localStorage.removeItem('pa_local_user');
      location.reload();
    }
  });
  document.getElementById('mobileLogoutBtn')?.addEventListener('click', e => {
    e.preventDefault();
    document.getElementById('logoutBtn').click();
  });

  // New entry
  document.getElementById('newEntryBtn')?.addEventListener('click', () => {
    editingId = null;
    document.getElementById('entryForm').reset();
    document.getElementById('entryModal').style.display = 'flex';
  });
  document.getElementById('closeEntry')?.addEventListener('click', () => {
    document.getElementById('entryModal').style.display = 'none';
  });

  document.getElementById('entryForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const sys = parseInt(document.getElementById('systolic').value);
    const dia = parseInt(document.getElementById('diastolic').value);
    const pulse = parseInt(document.getElementById('pulse').value) || null;
    const notes = document.getElementById('notes').value.trim();
    if (sys < 40 || sys > 300 || dia < 30 || dia > 200) {
      alert('Valores fuera de rango razonable.');
      return;
    }
    const data = { systolic: sys, diastolic: dia, pulse, notes, date: new Date().toISOString().slice(0,10), time: formatTime(Date.now()) };
    if (editingId) {
      await updateMeasurement(editingId, data);
    } else {
      await addMeasurement(data);
    }
    pressureData = await getAllMeasurements();
    document.getElementById('entryModal').style.display = 'none';
    updateUI();
    initChart();
    checkHighReadings();
    showSync('Guardado ✓', true);
  });

  // Settings
  document.getElementById('settingsBtn')?.addEventListener('click', e => {
    e.preventDefault();
    document.getElementById('settingsAge').value = userProfile.age || '';
    document.getElementById('settingsTargetSys').value = userProfile.targetSys || 120;
    document.getElementById('settingsModal').style.display = 'flex';
  });
  document.getElementById('mobileSettingsBtn')?.addEventListener('click', e => {
    e.preventDefault();
    document.getElementById('settingsBtn').click();
  });
  document.getElementById('closeSettings')?.addEventListener('click', () => {
    document.getElementById('settingsModal').style.display = 'none';
  });
  document.getElementById('saveProfileBtn')?.addEventListener('click', async () => {
    const age = parseInt(document.getElementById('settingsAge').value) || null;
    const targetSys = parseInt(document.getElementById('settingsTargetSys').value) || 120;
    await saveProfile({ age, targetSys });
    showSync('Perfil guardado', true);
    document.getElementById('settingsModal').style.display = 'none';
  });

  // Theme
  document.getElementById('themeToggle')?.addEventListener('click', () => {
    currentTheme = currentTheme === 'light' ? 'dark' : 'light';
    localStorage.setItem('theme', currentTheme);
    document.documentElement.setAttribute('data-theme', currentTheme);
  });

  // Language
  document.getElementById('languageSelect')?.addEventListener('change', e => {
    currentLang = e.target.value;
    localStorage.setItem('lang', currentLang);
    location.reload();
  });

  // Reminders
  document.getElementById('reminderBtn')?.addEventListener('click', () => {
    document.getElementById('reminderModal').style.display = 'flex';
  });
  document.querySelectorAll('.close-modal').forEach(btn => {
    btn.addEventListener('click', () => btn.closest('.modal').style.display = 'none');
  });

  // Export CSV
  document.getElementById('exportCsvBtn')?.addEventListener('click', exportCSV);
  document.getElementById('exportPdfBtn')?.addEventListener('click', exportPDF);
  document.getElementById('exportAllBtn')?.addEventListener('click', exportJSON);

  // Import
  document.getElementById('importFile')?.addEventListener('change', importJSON);

  // Search
  document.getElementById('searchInput')?.addEventListener('input', e => {
    const q = e.target.value.toLowerCase();
    filterHistory(q);
  });

  // Chart filters
  document.querySelectorAll('.chart-filters button').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.chart-filters button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      chartDays = parseInt(btn.dataset.days);
      initChart();
    });
  });

  // Onboarding
  bindOnboarding();
}

function bindOnboarding() {
  document.getElementById('onboardingNext')?.addEventListener('click', () => {
    document.getElementById('step1').classList.add('hidden');
    document.getElementById('step2').classList.remove('hidden');
  });
  document.getElementById('onboardingFinish')?.addEventListener('click', async () => {
    const age = parseInt(document.getElementById('ob_age')?.value) || null;
    const name = document.getElementById('ob_name')?.value.trim() || userProfile.name;
    const targetSys = parseInt(document.getElementById('ob_targetSys')?.value) || 120;
    const targetDia = parseInt(document.getElementById('ob_targetDia')?.value) || 80;
    await saveProfile({ age, name, targetSys, targetDia, onboardingDone: true });
    document.getElementById('onboardingModal').style.display = 'none';
    updateUI();
  });
  document.getElementById('onboardingSkip')?.addEventListener('click', async () => {
    await saveProfile({ onboardingDone: true });
    document.getElementById('onboardingModal').style.display = 'none';
  });
}

function updateUI() {
  const hasData = pressureData.length > 0;
  document.getElementById('emptyState').classList.toggle('hidden', hasData);
  document.querySelector('.dashboard-grid').classList.toggle('hidden', !hasData);
  if (!hasData) return;

  const last = pressureData[pressureData.length - 1];
  document.getElementById('lastVal').textContent = `${last.systolic}/${last.diastolic}`;

  // Weekly average (real)
  const weekAgo = Date.now() - 7 * 86400000;
  const weekData = pressureData.filter(d => (d.timestamp || 0) >= weekAgo);
  const avgSys = weekData.length ? Math.round(weekData.reduce((a,b)=>a+b.systolic,0)/weekData.length) : 0;
  const avgDia = weekData.length ? Math.round(weekData.reduce((a,b)=>a+b.diastolic,0)/weekData.length) : 0;
  document.getElementById('avgVal').textContent = weekData.length ? `${avgSys}/${avgDia}` : '—';
  document.getElementById('avgMeta').textContent = `${weekData.length} lecturas (7 días)`;

  const lastPulse = [...pressureData].reverse().find(d => d.pulse);
  document.getElementById('pulseVal').textContent = lastPulse ? lastPulse.pulse : '—';

  // Status card
  const cat = classifyBP(last.systolic, last.diastolic);
  document.getElementById('statusLabel').textContent = currentLang === 'es' ? cat.label : cat.labelEn;
  document.getElementById('statusDesc').textContent = BP_DESCRIPTIONS[cat.key][currentLang] || '';
  document.getElementById('statusBadge').style.background = cat.color;

  // History
  renderHistory(pressureData);
}

function renderHistory(data) {
  const body = document.getElementById('historyTableBody');
  body.innerHTML = '';
  [...data].reverse().slice(0, 20).forEach(entry => {
    const cat = classifyBP(entry.systolic, entry.diastolic);
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${formatDate(entry.timestamp)}</td>
      <td>${entry.time || formatTime(entry.timestamp)}</td>
      <td style="font-weight:600">${entry.systolic}/${entry.diastolic}</td>
      <td><span class="bp-badge" style="background:${cat.bg};color:${cat.color}">${currentLang==='es'?cat.label:cat.labelEn}</span></td>
      <td>${entry.pulse ? entry.pulse + ' BPM' : '—'}</td>
      <td style="font-size:0.85rem">${entry.notes || '—'}</td>
      <td>
        <button class="btn-row-action edit" onclick="editEntry(${entry.id})">Editar</button>
        <button class="btn-row-action delete" onclick="deleteEntry(${entry.id})">Borrar</button>
      </td>
    `;
    body.appendChild(tr);
  });
}

function filterHistory(q) {
  if (!q) return renderHistory(pressureData);
  const filtered = pressureData.filter(d =>
    String(d.systolic).includes(q) ||
    String(d.diastolic).includes(q) ||
    (d.notes || '').toLowerCase().includes(q)
  );
  renderHistory(filtered);
}

window.editEntry = async (id) => {
  const e = pressureData.find(d => d.id === id);
  if (!e) return;
  editingId = id;
  document.getElementById('systolic').value = e.systolic;
  document.getElementById('diastolic').value = e.diastolic;
  document.getElementById('pulse').value = e.pulse || '';
  document.getElementById('notes').value = e.notes || '';
  document.getElementById('entryModal').style.display = 'flex';
};

window.deleteEntry = async (id) => {
  if (!confirm('¿Borrar esta medición?')) return;
  await deleteMeasurement(id);
  pressureData = await getAllMeasurements();
  updateUI();
  initChart();
};

function initChart() {
  const ctx = document.getElementById('pressureChart')?.getContext('2d');
  if (!ctx) return;
  if (myChart) myChart.destroy();
  const cutoff = Date.now() - chartDays * 86400000;
  const filtered = pressureData.filter(d => (d.timestamp || 0) >= cutoff);
  myChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: filtered.map(d => formatDate(d.timestamp)),
      datasets: [
        { label: 'Sistólica', data: filtered.map(d => d.systolic), borderColor: '#6366f1', tension: 0.4, fill: false },
        { label: 'Diastólica', data: filtered.map(d => d.diastolic), borderColor: '#f43f5e', tension: 0.4, fill: false }
      ]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'top' } } }
  });
}

function checkHighReadings() {
  if (pressureData.length < 2) return;
  const lastTwo = pressureData.slice(-2);
  const high = lastTwo.every(d => d.systolic >= 140 || d.diastolic >= 90);
  if (high) {
    showSync('⚠️ 2 lecturas altas consecutivas. Consultá a tu médico.', true);
  }
}

function exportCSV() {
  const headers = ['Fecha','Hora','Sistólica','Diastólica','Pulso','Notas','Estado'];
  const rows = pressureData.map(d => {
    const cat = classifyBP(d.systolic, d.diastolic);
    return [formatDate(d.timestamp), d.time||formatTime(d.timestamp), d.systolic, d.diastolic, d.pulse||'', d.notes||'', cat.label].join(',');
  });
  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'PresionApp_datos.csv';
  a.click();
}

function exportPDF() {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  doc.setFontSize(16);
  doc.text('PresionApp — Reporte de Presión Arterial', 10, 15);
  doc.autoTable({
    startY: 25,
    head: [['Fecha','Hora','mmHg','Estado','BPM','Notas']],
    body: pressureData.map(d => {
      const cat = classifyBP(d.systolic, d.diastolic);
      return [formatDate(d.timestamp), d.time||'', `${d.systolic}/${d.diastolic}`, cat.label, d.pulse||'-', d.notes||''];
    })
  });
  doc.save('Reporte_Presion.pdf');
}

function exportJSON() {
  const data = { profile: userProfile, measurements: pressureData };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'PresionApp_backup.json';
  a.click();
}

async function importJSON(e) {
  const file = e.target.files[0];
  if (!file) return;
  const text = await file.text();
  try {
    const data = JSON.parse(text);
    if (data.measurements) {
      for (const m of data.measurements) {
        delete m.id;
        await addMeasurement(m);
      }
    }
    if (data.profile) await saveProfile(data.profile);
    pressureData = await getAllMeasurements();
    updateUI();
    initChart();
    alert('Datos importados correctamente.');
  } catch (err) {
    alert('Error al importar el archivo.');
  }
}

window.selectAvatar = src => {
  localStorage.setItem('pa_avatar', src);
  document.getElementById('userAvatar').src = src;
  document.getElementById('settingsAvatarPreview').src = src;
};

document.addEventListener('DOMContentLoaded', init);