# Falkon Scouting

React Native and Expo scouting app for FRC Team 589. Run project commands from
this repository root; the root scripts delegate to the app in `Frontend`.

## Setup

1. Install the locked dependency tree:

   ```powershell
   npm run setup
   ```

2. If `Frontend/.env.local` does not exist, copy `Frontend/.env.example` and
   ask a team lead for the environment values. Never commit `.env.local`.

3. Start the web app, a tunnel, or a same-network LAN server:

   ```powershell
   npm run web
   npm run start:tunnel
   npm run start:lan
   ```

The tunnel requires internet access to ngrok. If it cannot connect, use LAN
with the computer and phone on the same Wi-Fi, or use the web app.

## Development build (Expo Go alternative)

`expo-dev-client` is installed and the `development` EAS profile produces an
installable Android APK. Create and install it once:

```powershell
cd Frontend
npx eas-cli build --profile development --platform android
```

Then return to the repository root and start Metro for that app:

```powershell
npm run start:dev-client
```

Use `npm run start:dev-client:lan` if tunnel connectivity is unavailable.
Expo Go remains available explicitly through `npm run start:go`.

## Checks

```powershell
npm run typecheck
npm run lint
npm test
```
