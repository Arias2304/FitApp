import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.personal.gymycalendario',
  appName: 'Gym',
  webDir: 'dist',
  backgroundColor: '#0e1116',
  plugins: {
    SystemBars: { insetsHandling: 'css', style: 'DARK' },
    LocalNotifications: { smallIcon: 'ic_stat_gym', iconColor: '#B6F04A' },
  },
}
export default config
