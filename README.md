# PresionApp

PresionApp registra la presión arterial en el dispositivo y, si la persona lo elige, respalda esos datos en una cuenta de Supabase.

La aplicación abre directo en el registro. No hace falta iniciar sesión para cargar, guardar ni consultar mediciones.

## Qué hace

- Guarda mediciones y perfil en IndexedDB. Si IndexedDB no está disponible, usa `localStorage` como respaldo. Al iniciar pide `navigator.storage.persist()` cuando el navegador lo permite.
- Todo acceso a `localStorage` pasa por `safeStorage`, con `try/catch`.
- El aviso de carga tiene un corte de seguridad: desaparece aunque falle la lectura local o la red.
- Cada medición se puede editar, incluida la fecha y la hora. Al guardar se recalcula `measuredAt` y el historial, los gráficos y la sincronización usan ese nuevo instante, sin cambiar el `clientId`.
- **Importar mediciones** abre un menú para JSON o CSV. Al importar, no duplica una medición que ya existe (mismo `clientId` o misma fecha, hora, presión y pulso).
- **Exportar mediciones** abre un menú para PDF, CSV o JSON. Si el navegador lo permite, también se puede compartir el CSV.
- El gráfico de 7 días muestra líneas suaves y un punto por toma, con las líneas objetivo del perfil. El de 30 días usa barras de rango diario y una línea de tendencia.
- Genera un PDF para el médico con selector de fechas, promedios de mañana (05:00–11:59) y noche (18:00–23:59), la cantidad de tomas por categoría y, debajo de la tabla, los gráficos semanal y mensual.
- Cada toma puede incluir brazo, posición y si se tomó la medicación. Esos campos están en un bloque opcional del formulario.
- Es una PWA instalable: `manifest.webmanifest`, íconos y `sw.js` con rutas relativas, pensadas para GitHub Pages.

## Respaldo opcional en la nube

El botón **Respaldar en la nube** abre la cuenta. El inicio de sesión es opcional:

- Entrar con Google
- Link mágico por email

Al entrar, la app fusiona las mediciones locales y remotas usando `client_id`, de modo que un mismo registro no se duplica. El perfil se sincroniza con la tabla `profiles`. Si no hay conexión, los cambios quedan en el dispositivo y se envían al volver la señal o al pulsar **Sincronizar ahora**.

Estados visibles:

- **Solo en este dispositivo:** no hay sesión.
- **Sincronizado:** hay sesión y no quedan cambios pendientes.
- **Pendiente de sincronizar:** hay sesión, pero faltan cambios por enviar, no hay red o la última sincronización falló.

Cerrar sesión no borra las mediciones guardadas en este dispositivo.

La clave usada en el navegador es la clave publicable. Cada usuario autenticado solo puede leer y escribir sus propias filas, por las políticas de Row Level Security.

Para que el regreso de Google o del link mágico funcione, la URL de la app tiene que estar en **Authentication → URL Configuration** del proyecto de Supabase. El valor que envía la app es `window.location.origin + window.location.pathname`. En GitHub Pages eso es `https://cesarcard1981.github.io/PresionAPP/`. En una prueba local, agregá también el origen local, por ejemplo `http://localhost:4173/`.

## Clasificación de la presión

La app y este documento usan la misma escala. Se aplica la primera regla que coincida:

| Orden | Categoría | Criterio |
| --- | --- | --- |
| 1 | Hipertensión III | Sistólica ≥ 180 o diastólica ≥ 110 |
| 2 | Hipertensión II | Sistólica ≥ 160 o diastólica ≥ 100 |
| 3 | Hipertensión I | Sistólica ≥ 140 o diastólica ≥ 90 |
| 4 | Hipotensión | Sistólica < 90 o diastólica < 60, solo si no hay hipertensión |
| 5 | Normal-Alta | Sistólica ≥ 130 o diastólica ≥ 85 |
| 6 | Normal | Sistólica ≥ 120 o diastólica ≥ 80 |
| 7 | Óptima | Por debajo de los umbrales anteriores |

Si la hipertensión I aparece, el texto de la app dice **Consultá tu médico**.

Esta clasificación es orientativa y no reemplaza una evaluación médica.

## Recordatorios

Se pueden configurar hasta dos horarios diarios. Las alertas locales funcionan mientras la app esté abierta. Si se cierra la pestaña o la aplicación, el navegador no puede mostrarlas.

## Cómo abrirla

Es un sitio estático. En local:

```bash
python3 -m http.server 4173
```

Después abrí `http://localhost:4173/`.

En producción se publica con GitHub Pages desde este repositorio.

La política de privacidad está en [`privacy.html`](./privacy.html). En GitHub Pages queda en `https://cesarcard1981.github.io/PresionAPP/privacy.html`.

## Versiones fijadas

No se usa `@latest`.

- `lucide` 1.94.0
- `chart.js` 4.6.3
- `jspdf` 4.2.1
- `jspdf-autotable` 5.0.9
- `@supabase/supabase-js` 2.121.0

## Pruebas de la lógica

```bash
node --test test/model.test.mjs
```
