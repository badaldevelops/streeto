# Qtoo Business Android app setup

The Android shell uses the existing `https://business.qtoo.in` app and adds native Android push notification support. Customer and Super Admin remain web apps. Keep Firebase and release signing files out of Git.

## Firebase

1. In Firebase, create/register the Android app with package name `com.qtoo.business`, enable Firebase Cloud Messaging, and download its `google-services.json` into `android/app/google-services.json`. The file is ignored by Git.
2. Create a Firebase service account with permission to send FCM messages. Add these as encrypted Cloudflare Worker secrets on the `qtoo.in` Customer/API worker: `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY`. Store the private key with its PEM newlines (or `\n` escapes). Never commit these values or place them in the Android app.
3. Apply `prisma/migrations/20261127120000_add_business_native_push_tokens/migration.sql` to the production database before deploying the API worker. The Business worker forwards `/api/*` to `qtoo.in`.
4. Deploy the Customer/API worker after adding the secrets and database migration. Business orders send FCM only to tokens registered to the order's company. Paid orders use the existing payment-confirmation notification hook.

## Build and publish

Install Android SDK platform 36, Android build tools 36.0.0, and JDK 21. Add the `android` directory to Android Studio or use its included Gradle wrapper.

Synchronize Capacitor plugins with `npx cap sync android`. If there is no release keystore yet, create one with Android Studio or `keytool` and store it securely outside Git. Provide its path and passwords through `QTOO_ANDROID_KEYSTORE`, `QTOO_ANDROID_STORE_PASSWORD`, `QTOO_ANDROID_KEY_ALIAS`, and `QTOO_ANDROID_KEY_PASSWORD`. Then run `npm run android:publish-apk`. The script requires Firebase config and release signing values, builds a signed release APK, and copies it to `public/downloads/qtoo-business.apk`; deploy the Customer website to publish the download page and APK together. Keep a secure backup of the release keystore: future APK updates must use the same signing key.

## Phone setup and verification

Install the signed APK on an Android device, sign in as a Business Admin, and tap **Enable notifications**. Android 13 and later show a runtime notification permission prompt. The app creates the `New business orders` channel with the bundled Qtoo bell sound. If alerts are delayed, open Android notification settings and set Qtoo Business battery use to unrestricted where the phone offers that option.

Verify one paid order in each state: app open, backgrounded, removed from Recents, and lock screen. Tap each notification and confirm it opens that order. Also verify two devices for one business both receive alerts, and a device signed in to another business does not. Android Force Stop, disabled notifications/channel, no network, or manufacturer battery controls can prevent timely delivery; no app can bypass Android Force Stop. The Android device checks must be completed on real devices before calling the release verified.

Capacitor is configured to load the existing Business domain so live authentication, order, and dashboard behavior stays on the existing web application. This requires internet access and is not an offline copy of the webapp.
