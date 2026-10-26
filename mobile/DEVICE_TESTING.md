# Testing on a phone

How to run Circuvo Mobile on a real Android phone or iPhone against the local API, what to check, and what the first round of device testing found (26 Oct 2026).

## 1. Start the servers

From the repository root, start the API and the Expo dev server:

```bash
npm run dev -w server
```

```bash
npm run start --prefix mobile -- --port 8081
```

Keep `EXPO_PUBLIC_API_URL=http://localhost:4000/api/v1` in `mobile/.env`. In development the app swaps `localhost` for your computer's address from Expo, so the phone reaches the API without editing anything (`src/lib/env.ts`). `EXPO_PUBLIC_MOCK_API` must be `0` to use the real API.

The phone and the computer must be on the same Wi-Fi network.

## 2. Open the app in Expo Go

### Android

1. Install **Expo Go** from the Play Store.
2. Open it, tap **Enter URL manually** and type `exp://<your-computer-ip>:8081`, or scan the QR code the Expo server prints.
3. Wait for the **Downloading JavaScript bundle** bar. The first load takes about 30 seconds.

### iPhone

Expo Go on iPhone only opens a project when the **same Expo account** is signed in on the phone and on the computer.

1. Create a free account at [expo.dev/signup](https://expo.dev/signup) and verify the email.
2. Sign in on the computer, from the `mobile` folder:

   ```bash
   npx expo login --no-browser --username <your-expo-username>
   ```

   Type the password when asked. Use `--no-browser`: on Windows the default browser sign-in can crash while opening the browser.
3. Check it worked:

   ```bash
   npx expo whoami
   ```

4. Restart the Expo dev server so it picks up the account.
5. Install **Expo Go** from the App Store, open it and sign in with the same account (profile icon → **Log in**).
6. Open Safari, go to `exp://<your-computer-ip>:8081` and tap **Open**. Or open the project from **Development servers** on Expo Go's Home tab.
7. Tap **Allow** when iPhone asks to find devices on the local network. If you deny it, the app can't reach the computer; turn it back on in Settings → Privacy & Security → Local Network → Expo Go.

## 3. What to check

You need a household account and an admin-approved collector account. Use one phone for each, or a phone and the web preview at `http://localhost:8081`.

| # | Check | How | What you should see |
|---|---|---|---|
| 1 | Sign in | Sign in as the household | Home loads your points, reminders and pickups |
| 2 | Session survives a reload | Shake the phone → **Reload** | Home again, no sign-in screen |
| 3 | Sign out / sign in | **Account** → **Sign out**, then sign in again | Both succeed (sign-out is CSRF-protected) |
| 4 | Camera upload | **Scan with Vision AI** → **Take photo** → **Analyse** | A scan result. Can take up to a minute when Gemini is busy |
| 5 | GPS address | **Request a pickup** → **Pickup address** | Coordinates and a street address fill in by themselves. Don't submit |
| 6 | Live updates | Create a pickup on the phone, keep its screen open, cancel it from a second device | The phone switches to **Cancelled** within a second, untouched |
| 7 | Collector location | See below | The household sees the collector's distance |

Every check that creates a pickup notifies real collectors near the address. Cancel test pickups straight away.

### Collector location sharing

1. **Household:** request a pickup for **today**. Under **Preferred collectors**, choose your collector account so the request goes to it first.
2. **Collector:** **Jobs** tab → open the pickup → enter a price per kilo → **Send offer**.
3. **Household:** **Accept offer** → **Accept**.
4. **Collector:** open the job and tap **Start trip**, then allow location. The job shows **"Sharing your location with the household"**. Keep the screen on; sharing stops in the background.
5. **Household:** open the pickup. The **Your collector** card shows the distance, e.g. "1.8 km · away · updated just now". The phone sends a new position every 10 seconds, but only after it has moved 25 metres.
6. **Clean up:** collector taps **Pause this job** → reason → **Pause job**, then the household taps **Cancel pickup**. A household can't cancel an accepted pickup until the collector pauses it.

**Check which job you're on.** The collector's **Today** tab always puts a job that is already under way in the top card (on the way, arrived, or waiting for weight confirmation). A newly accepted job then appears under **Up next**. Before tapping **Start trip**, check the household name and address at the top of the job.

## 4. Results — 26 Oct 2026

| Check | Android | iPhone |
|---|---|---|
| Sign in | ✅ | ✅ |
| Session survives a reload | ✅ | ✅ |
| Sign out / sign in | ✅ | ✅ |
| Camera upload | ✅ | ✅ |
| GPS address | ✅ | ✅ |
| Live updates | ✅ | ✅ |
| Collector location sharing | — | ✅ |

Not yet tested on a device:

- Location sharing with the collector's screen off. Expo Go can't do this; it needs a development build and a background-location permission review (`MOBILE_APP_PLAN.md` §12.7).
- Push notifications and Google sign-in, which are still on the roadmap.

## 5. Bugs found and fixed

| Problem | Cause | Fix |
|---|---|---|
| Photo uploads showed "Can't reach Circuvo" on phones | SDK 58 uses `expo/fetch`, which rejects React Native's `{ uri, name, type }` form-data parts before the request leaves the phone | Upload parts now read the file through `expo-file-system` (`12dca76`) |
| The request form didn't look up the location until tapped | GPS only started on tap, even with no saved address | It starts as soon as the form opens. In a browser, the form asks you to type the street, because browsers can't turn coordinates into an address (`7fd74da`) |
| The household never saw the collector card or distance | `GET /pickups/:id` never includes the assigned collector, so the card hid itself | The card reads the collector from `/pickups/:id/tracking`, and the mock API now omits it the same way (`8bad9fe`) |

## 6. Troubleshooting

| Symptom | What to check |
|---|---|
| "Can't reach Circuvo" | Same Wi-Fi on phone and computer; the API is running on port 4000. In development the real error is also printed to the Expo log as `[api] … failed:` |
| iPhone: "You need to be signed in to Expo Go and Expo CLI" | Sign in on both with the same account (section 2), then restart the Expo server |
| iPhone opens nothing | Use Safari with the `exp://` address, and allow **Local Network** for Expo Go |
| "Allow location access…" | Turn on location for Expo Go in the phone's settings, then try again |
| Collector card says "Waiting for the collector's location" | The collector's job must be **On the way**, with its screen open; move the phone 25 metres |
| Household can't cancel | A collector accepted it; the collector must pause the job first |
