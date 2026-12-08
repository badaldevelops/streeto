import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.qtoo.business",
  appName: "Qtoo Business",
  webDir: "www",
  server: {
    // The authenticated Business app is served by the existing production app.
    // The public website root is the APK download page; open the actual
    // business app directly when launched inside the Android APK.
    url: "https://business.qtoo.in/business-login",
    cleartext: false,
    allowNavigation: ["business.qtoo.in"],
  },
  plugins: {
    PushNotifications: {
      // The web layer schedules the native foreground notification itself so
      // foreground and background alerts use the same custom-sound channel.
      presentationOptions: [],
    },
  },
};

export default config;
