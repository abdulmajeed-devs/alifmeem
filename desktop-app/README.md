# Alif Meem Desktop

A native Rust tray app for Windows 10/11 x64. The countdown uses the selected Alif Meem location in Pakistan. The click-through widget gradually brightens in the final 30 minutes.

## First use

1. Search for a city or choose **Detect my location**. Confirm the result with **Use selected place**.
2. Select **Azan Ringtone**, **Osman Azan**, or **Custom MP3**. Use **Choose custom MP3** to import your own recording. Preview the sound, set the volume and timing, then select **Enable Azan reminders** and save. New settings default to five minutes before prayer.
3. Use **Win+L** to stop a scheduled Azan. Enable **Allow Stop Azan in the tray** to add that control. The cross on the settings window returns the app to the tray, where **Exit** closes it.

The app skips scheduled audio while Windows is locked or asleep. It resumes the countdown on unlock or wake. Asr uses Hanafi timing by default. Settings also offer Shafi‘i timing and fixed overlay opacity.

## Build and installer

Use the stable Rust MSVC toolchain and the Visual Studio C++ build tools with a Windows SDK. From this directory, build the release executable:

```powershell
cargo build --release
```

The executable is `target/release/alif-meem.exe`. To package it, open `installer/alif-meem.iss` in Inno Setup 6.3 or later and compile the installer. The installer writes `installer/output/AlifMeemDesktop-Setup.exe` and offers optional launch at sign-in.

## API and data

The app uses `https://alifmeem.net` for city search, nearest-place lookup, and monthly schedules. The location lookup sends coordinates only when the user selects **Detect my location**. The on-device settings save the confirmed place ID and label.

Bundled defaults live in `data/default-settings.json`. The app writes per-user data under `%LOCALAPPDATA%\AlifMeem\Desktop`:

| File | Contents |
| --- | --- |
| `settings.json` | Selected place, Asr timing, overlay preferences, and audio preferences |
| `schedule.json` | Cached Alif Meem schedule and its last refresh date |
| `played.json` | Recent prayer alerts already played |
| `azan.mp3` | The user's imported recording |

Saved prayer times work offline for the dates covered by the cache. For development against the local website, set the API origin before opening the app:

```powershell
$env:ALIFMEEM_DESKTOP_API = 'http://127.0.0.1:3000'
.\target\release\alif-meem.exe
```

Local API sessions use a separate `%LOCALAPPDATA%\AlifMeem\Desktop-Local` data folder.
