import test from 'node:test';
import assert from 'node:assert/strict';
import {
    aggregateByDay,
    applyReadingDateTime,
    classifyBP,
    createSafeStorage,
    csvToReadings,
    importCsvReadings,
    importReadings,
    lastNDaysReadings,
    planProfile,
    planSync,
    readingFingerprint,
    readingToRow,
    sortReadings,
    stampFromLocalDateTime,
    summarizeReadings,
    readingsToCsv
} from '../lib/model.js';

test('la escala de clasificación respeta el orden de reglas', () => {
    assert.equal(classifyBP(185, 55).key, 'hyp3');
    assert.equal(classifyBP(150, 110).key, 'hyp3');
    assert.equal(classifyBP(160, 90).key, 'hyp2');
    assert.equal(classifyBP(150, 100).key, 'hyp2');
    assert.equal(classifyBP(140, 80).key, 'hyp1');
    assert.equal(classifyBP(130, 90).key, 'hyp1');
    assert.equal(classifyBP(89, 70).key, 'low');
    assert.equal(classifyBP(119, 59).key, 'low');
    assert.equal(classifyBP(130, 80).key, 'high_normal');
    assert.equal(classifyBP(120, 85).key, 'high_normal');
    assert.equal(classifyBP(120, 79).key, 'normal');
    assert.equal(classifyBP(119, 80).key, 'normal');
    assert.equal(classifyBP(119, 79).key, 'optimal');
    assert.equal(classifyBP(90, 60).key, 'optimal');
});

test('safeStorage no lanza si el almacenamiento falla', () => {
    const broken = {
        getItem() { throw new Error('blocked'); },
        setItem() { throw new Error('blocked'); },
        removeItem() { throw new Error('blocked'); }
    };
    const storage = createSafeStorage(broken);
    assert.equal(storage.get('theme'), null);
    assert.equal(storage.set('theme', 'dark'), false);
    storage.remove('theme');
});

test('la fusión no duplica un client_id y el cambio local pendiente gana', () => {
    const local = [{
        clientId: 'abc',
        systolic: 128,
        diastolic: 82,
        pulse: 70,
        measuredAt: '2026-12-01T08:00:00.000Z',
        date: '2026-12-01',
        time: '08:00',
        notes: 'local',
        dirty: true,
        syncedAt: '2026-12-01T08:00:00.000Z'
    }];
    const remote = [{
        id: 'r1',
        client_id: 'abc',
        systolic: 140,
        diastolic: 90,
        pulse: 80,
        measured_at: '2026-12-01T08:00:00.000Z',
        notes: 'remoto',
        updated_at: '2026-12-02T08:00:00.000Z'
    }, {
        id: 'r2',
        client_id: 'xyz',
        systolic: 118,
        diastolic: 76,
        measured_at: '2026-12-03T19:00:00.000Z',
        updated_at: '2026-12-03T19:00:00.000Z'
    }];
    const plan = planSync(local, remote);
    const ids = plan.readings.map((r) => r.clientId);
    assert.equal(new Set(ids).size, ids.length);
    assert.equal(plan.readings.length, 2);
    assert.equal(plan.readings.find((r) => r.clientId === 'abc').systolic, 128);
    assert.equal(plan.upserts.some((r) => r.clientId === 'abc'), true);
    assert.equal(plan.readings.some((r) => r.clientId === 'xyz'), true);
});

test('un borrado local pide borrar la fila remota', () => {
    const plan = planSync([{
        clientId: 'gone',
        systolic: 120,
        diastolic: 80,
        measuredAt: '2026-12-01T08:00:00.000Z',
        deleted: true,
        dirty: true
    }], [{
        id: 'r1',
        client_id: 'gone',
        systolic: 120,
        diastolic: 80,
        measured_at: '2026-12-01T08:00:00.000Z',
        updated_at: '2026-12-01T08:00:00.000Z'
    }]);
    assert.deepEqual(plan.deletes, ['gone']);
    assert.equal(plan.readings[0].deleted, true);
});

test('importar el mismo backup no duplica mediciones', () => {
    const existing = [{
        clientId: 'one',
        systolic: 120,
        diastolic: 80,
        pulse: 70,
        measuredAt: '2026-12-01T08:00:00.000Z',
        date: '2026-12-01',
        time: '08:00'
    }];
    const incoming = [
        { clientId: 'one', systolic: 120, diastolic: 80, pulse: 70, measuredAt: '2026-12-01T08:00:00.000Z' },
        { clientId: 'two', systolic: 120, diastolic: 80, pulse: 70, measuredAt: '2026-12-01T08:00:00.000Z' },
        { clientId: 'three', systolic: 130, diastolic: 85, pulse: 72, measuredAt: '2026-12-02T19:30:00.000Z' }
    ];
    const result = importReadings(existing, incoming);
    assert.equal(result.added, 1);
    assert.equal(result.readings.length, 2);
    assert.equal(result.readings.filter((r) => readingFingerprint(r) === readingFingerprint(existing[0])).length, 1);
});

test('el perfil local pendiente se sube y uno limpio toma el remoto más nuevo', () => {
    const pushed = planProfile({ displayName: 'Ana', dirty: true, syncedAt: null }, null);
    assert.equal(pushed.push, true);

    const pulled = planProfile(
        { displayName: 'Ana', dirty: false, syncedAt: '2026-12-01T00:00:00.000Z' },
        { display_name: 'Bea', medication: 'si', target_sys: 130, target_dia: 80, language: 'es', theme: 'dark', reminder_settings: { times: ['08:00'], onboardingDone: true }, updated_at: '2026-12-10T00:00:00.000Z' }
    );
    assert.equal(pulled.push, false);
    assert.equal(pulled.profile.displayName, 'Bea');
    assert.equal(pulled.profile.theme, 'dark');
});

test('el resumen separa mañana y noche y cuenta categorías', () => {
    const readings = [
        { systolic: 118, diastolic: 76, time: '08:15', date: '2026-12-01', measuredAt: '2026-12-01T11:15:00.000Z' },
        { systolic: 142, diastolic: 92, time: '21:00', date: '2026-12-01', measuredAt: '2026-12-02T00:00:00.000Z' },
        { systolic: 130, diastolic: 84, time: '15:00', date: '2026-12-02', measuredAt: '2026-12-02T18:00:00.000Z' }
    ];
    const summary = summarizeReadings(readings, '2026-12-01', '2026-12-01');
    assert.equal(summary.total, 2);
    assert.equal(summary.morning.count, 1);
    assert.equal(summary.morning.systolic, 118);
    assert.equal(summary.night.count, 1);
    assert.equal(summary.night.systolic, 142);
    assert.equal(summary.counts.optimal, 1);
    assert.equal(summary.counts.hyp1, 1);
    const csv = readingsToCsv(summary.inRange, 'es');
    assert.match(csv, /sistolica/);
    assert.match(csv, /Óptima/);
});

test('editar fecha y hora recalcula measured_at y reordena el historial', () => {
    const original = {
        clientId: 'keep-me',
        systolic: 128,
        diastolic: 82,
        pulse: 70,
        measuredAt: '2026-12-10T15:00:00.000Z',
        date: '2026-12-10',
        time: '12:00',
        notes: 'control',
        dirty: false
    };
    const stamp = stampFromLocalDateTime('2026-12-08', '07:30');
    assert.ok(stamp);
    assert.equal(stamp.date, '2026-12-08');
    assert.equal(stamp.time, '07:30');
    const edited = applyReadingDateTime(original, '2026-12-08', '07:30');
    assert.equal(edited.clientId, 'keep-me');
    assert.equal(edited.measuredAt, stamp.measuredAt);
    assert.equal(edited.date, '2026-12-08');
    assert.equal(edited.time, '07:30');
    assert.equal(edited.systolic, 128);

    const later = {
        clientId: 'later',
        systolic: 120,
        diastolic: 80,
        measuredAt: '2026-12-09T12:00:00.000Z',
        date: '2026-12-09',
        time: '09:00'
    };
    const ordered = sortReadings([later, edited]);
    assert.equal(ordered[0].clientId, 'keep-me');
    assert.equal(ordered[1].clientId, 'later');

    const row = readingToRow({ ...edited, dirty: true }, 'user-1');
    assert.equal(row.client_id, 'keep-me');
    assert.equal(row.measured_at, stamp.measuredAt);

    const plan = planSync(
        [{ ...edited, dirty: true, syncedAt: '2026-12-10T15:00:00.000Z' }],
        [{
            id: 'r1',
            client_id: 'keep-me',
            systolic: 128,
            diastolic: 82,
            pulse: 70,
            measured_at: original.measuredAt,
            updated_at: '2026-12-10T15:00:00.000Z'
        }]
    );
    assert.equal(plan.upserts.length, 1);
    assert.equal(plan.upserts[0].clientId, 'keep-me');
    assert.equal(plan.upserts[0].measuredAt, stamp.measuredAt);
    assert.equal(plan.readings.length, 1);
});

test('una fecha u hora inválida no produce sello', () => {
    assert.equal(stampFromLocalDateTime('2026-13-01', '08:00'), null);
    assert.equal(stampFromLocalDateTime('2026-12-01', '25:00'), null);
    assert.equal(stampFromLocalDateTime('', '08:00'), null);
    assert.equal(applyReadingDateTime({ clientId: 'x' }, 'nope', '08:00'), null);
});

test('el agregado diario resume promedios y rangos por fecha', () => {
    const readings = [
        { systolic: 120, diastolic: 80, date: '2026-12-01', time: '08:00', measuredAt: '2026-12-01T11:00:00.000Z' },
        { systolic: 140, diastolic: 90, date: '2026-12-01', time: '21:00', measuredAt: '2026-12-02T00:00:00.000Z' },
        { systolic: 118, diastolic: 76, date: '2026-12-02', time: '09:00', measuredAt: '2026-12-02T12:00:00.000Z' }
    ];
    const days = aggregateByDay(readings);
    assert.equal(days.length, 2);
    assert.equal(days[0].date, '2026-12-01');
    assert.equal(days[0].count, 2);
    assert.equal(days[0].avgSys, 130);
    assert.equal(days[0].avgDia, 85);
    assert.equal(days[0].minDia, 80);
    assert.equal(days[0].maxSys, 140);
    const recent = lastNDaysReadings(readings, 7, Date.parse('2026-12-03T00:00:00.000Z'));
    assert.equal(recent.length, 3);
});

test('importar CSV no duplica por huella y acepta encabezados en español', () => {
    const existing = [{
        clientId: 'one',
        systolic: 120,
        diastolic: 80,
        pulse: 70,
        date: '2026-12-01',
        time: '08:00',
        arm: 'izquierdo',
        position: 'sentado',
        measuredAt: stampFromLocalDateTime('2026-12-01', '08:00').measuredAt
    }];
    const csv = [
        'fecha,hora,sistolica,diastolica,pulso,estado,brazo,posicion,medicacion,notas',
        '2026-12-01,08:00,120,80,70,Óptima,Izquierdo,Sentado,si,igual',
        '2026-12-02,19:30,130,85,72,Normal-Alta,Derecho,De pie,no,"después, caminar"'
    ].join('\n');
    const parsed = csvToReadings(csv);
    assert.equal(parsed.length, 2);
    assert.equal(parsed[1].notes, 'después, caminar');
    assert.equal(parsed[1].arm, 'derecho');
    const result = importCsvReadings(existing, csv);
    assert.equal(result.added, 1);
    assert.equal(result.skipped, 1);
    assert.equal(result.readings.length, 2);
});
