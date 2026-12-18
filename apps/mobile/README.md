# @chore/mobile

A proof-of-concept [Tauri 2](https://v2.tauri.app) shell that runs the web app as an
Android app. It bundles no web code, because `apps/web` needs its server (page loads, remote
functions, session cookies). The shell opens a URL instead, set in
[tauri.conf.json](src-tauri/tauri.conf.json):

- dev: `devUrl`, the local dev server
- builds: `frontendDist`, the deployed site

## Setup

Install Android Studio with an SDK, NDK and emulator, plus Rust 1.91 or later with the
Android targets:

```sh
rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android
export ANDROID_HOME="$HOME/Library/Android/sdk"
export NDK_HOME="$ANDROID_HOME/ndk/<version>"
export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
```

`apps/web/.env` must be filled in (see the root README).

## Commands

- `pnpm --filter @chore/mobile android:dev`: starts the web dev server and runs the app on
  an emulator or connected device. Port 5173 must be free.
- `pnpm --filter @chore/mobile tauri android build --apk --debug --target aarch64`: an
  installable APK that opens the **production** site. Stop `android:dev` first, or the
  build hangs.
- `pnpm --filter @chore/mobile android:build`: a release APK. It needs
  [signing](https://v2.tauri.app/distribute/sign/android/) before it can be installed.

## Notifications

The [notification plugin](https://v2.tauri.app/plugin/notification/) replaces
`window.Notification` in the app, so the site uses the standard web API and gets native
Android notifications:

```js
if ((await Notification.requestPermission()) === 'granted') {
	new Notification('Your turn: Unload Dishwasher', { body: 'Due today' });
}
```

These only show while the app is running. The site may only use them from the URLs listed
in [capabilities/notifications.json](src-tauri/capabilities/notifications.json), and those
three notification commands are all it is allowed to call.

## Not done yet

iOS, release signing, push notifications from the server, a notification icon, an offline screen, and opening invite links in
the app.
