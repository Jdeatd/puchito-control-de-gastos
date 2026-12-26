# Puchito — Control de Gastos

App móvil (PWA + Android APK con Capacitor) para control de gastos 50/30/20 en euros (`€`), con estética táctil Liquid Glass, calendario arrancable por estaciones, tablero de corcho de metas, gráfico interactivo en forma de Snorlax y sincronización en Supabase.

## Descargar APK en Android

1. Abre la pestaña **Releases** de este repositorio.
2. Descarga **`Puchito.apk`**.
3. Ábrelo en tu celular Android, acepta *Instalar apps desconocidas* si aparece el aviso y listo.

## Desarrollo local

```bash
npm install
npm run dev
```

## Compilar APK manualmente

```bash
npm run cap:sync
cd android
./gradlew assembleDebug
```

El APK queda en `android/app/build/outputs/apk/debug/app-debug.apk`.
