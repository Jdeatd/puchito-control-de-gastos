import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.puchito.gastos',
  appName: 'Puchito',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#FAF6F0',
  },
  plugins: {
    SystemBars: {
      insetsHandling: 'disable',
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_puchito',
      iconColor: '#3E966D',
    },
  },
};

export default config;
