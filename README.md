# Altis Studio Beta

Choose a 2015 Toyota Corolla Altis or a Pakistan Suzuki Alto AGS. Pick a colour and variant, then select **Preview dashboard**. The year and trim of the Alto can stay unspecified. Driver name and plate are optional.

## One Android installer

Both cars use [the same signed APK](https://car-app-psi-rose.vercel.app/api/download). It requires Android 6 or later, a compatible current Android System WebView and permission to install apps on the head unit. It runs directly on Android. Android Auto and CarPlay projection cannot install this app.

1. Park the car and install the APK using the head unit's file manager. Restore any temporary installation permission afterwards.
2. Open **Altis Studio** as an ordinary app. Select the car and tap **Start launcher**. The app remembers your choice. Use **Apps → My car** to switch later.
3. Check the factory reverse camera, sound, steering controls, GPS, display size and startup speed before considering a change of default Home app. Keep the original launcher installed. If anything important stops working, keep the factory Home app selected.

You can also set up your car on the website. Pick **Free Android APK → Save car profile** and copy the JSON file and APK to USB. On the head unit choose **Import profile**, check the details and confirm. Android browsers can send the same selection to an installed copy through **Open in installed app**. A profile includes any name and plate you enter. Share just the APK with other drivers.

## Optional updates

Install **1.5 or later** once over any earlier beta, keeping the old app installed. Future versions can be downloaded from the launcher. It periodically checks a small [release file](updates.json) on GitHub while open. This request includes no driver name, plate, location or car readings.

- **Update now** downloads the new package after you choose it. While parked, follow the Android prompts to allow installation if required and confirm the update. The app checks file size, SHA-256, version, package and signer before opening Android's installer.
- **Later** dismisses that version. Use **Settings → System → Check for updates** to revisit it manually.
- New accent colours and supported trim labels can refresh without downloading an APK. Four additional colours are included in this release. The dashboard works offline with locally saved preferences.

The updater depends on the public GitHub repository. Keep the release file and signed APK together on main. The web demo uses the site's own copy of the catalog and does not launch the Android updater.

## Try the controls

- Select **Test car** on the web or **Vehicle → Test display** on Android to simulate all four doors, the trunk or hatch, bonnet and lights. **Apps → Engine**, **Tyres** and **Parking** each have a test mode.
- Tap **Enable GPS** and grant location access. **Maps → Use live map** requests map tiles for the visible area from OpenStreetMap. Optional weather requests the selected city's coordinates from Open-Meteo. The camera preview starts only on request.
- The browser demo has no vehicle connection. Live readings in the APK depend on the head unit, permissions and a compatible read-only data source. Choosing a car changes the graphics and preferences. It cannot add sensors or unlock vendor camera feeds. Use the original instruments, mirrors and factory camera.

The web demo stores settings for the current browser tab. **Apps → Install web demo** adds the browser version to a supported device. After the first successful load, the browser can reopen the dashboard offline. The APK download, web audio, live map and weather require connectivity. The APK bundles its dashboard, vehicle graphics and three music tracks.

## Owner dashboard

Open [the owner dashboard](https://car-app-psi-rose.vercel.app/admin/) and enter the private owner key. A secure, HTTP-only session expires after eight hours. The repository contains the public verifier only. A deployment can override it with a random 32-byte base64url key in the server-only `ALTIS_OWNER_KEY` environment variable. Never put a usable sign-in key in this repository.

- The all-time total and per-version figures are public GitHub Release asset counts. The dashboard refreshes while visible. Repeated downloads count. Installations, individual drivers, legacy raw links, the backup file, USB copies and native updater traffic are outside these metrics.
- The website's main download button redirects to the same signed release file for both cars. The app saves aggregate website request counts by chosen model and Pakistan calendar day. No driver name, plate, GPS, device ID or address is stored by the counter. Hosting providers handle normal network requests.
- The last 7 or 30 days can be exported to CSV. Vercel Runtime Cache yields estimates that may lose requests under concurrency or eviction. For durable atomic counters, configure a Redis REST store using `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` together. Only new requests enter that store. Request counters expire after 30 days.

### Optional panel reports

In the 1.6 test build, **Settings → System → Panel check** shows Android hardware features and a recommended performance mode. The local check and the optional app scan do not submit a report. **Review report → Send once** shares only the panel model, Android API level, rounded memory, recommended mode and launcher version. The hosting service handles a normal HTTPS request.

The dashboard shows estimated submission counts by model, Android API, RAM and recommended mode over the last 30 Pakistan calendar days. A panel can submit again after 24 hours. Counts may include repeats and can change if temporary cache entries expire. Each feature still needs a real-world test on the installed head unit.

### Publish an Android update

Open the production [owner dashboard](https://car-app-psi-rose.vercel.app/admin/) on a phone or computer. Choose **Publish update**, select the newer signed APK and add release notes. Check **Review update**, then confirm with **Publish update**. A queued update can be cancelled before processing starts. Reopen this panel to see progress.

The website verifies the package, original signer and version. APKs up to 64 MiB upload in small parts. The upload and approval use temporary Vercel Runtime Cache storage in one region. Review within 30 minutes. If a request is still waiting after four hours or a file is evicted, check the live version first and upload again.

The [Android release workflow](https://github.com/Maviyaa/car-app/actions/workflows/publish-android.yml) checks for approved releases about every 15 minutes. Scheduled checks can be delayed. For immediate processing choose **Run workflow** on main with the connection test unchecked. The connection test only checks identity and the current signed package. After 60 days without repository activity, [GitHub may disable scheduled runs](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule). Re-enable the workflow in Actions if needed.

GitHub Actions uses a short-lived workflow identity and verifies the package again with Android SDK tools. It publishes the APK and notes to a GitHub release and updates downloads/Altis-Studio.apk and updates.json on main. The GitHub release and website can take different amounts of time to refresh. Drivers choose whether to install.

Keep the signing key offline. This workflow needs no personal token. For optional immediate dispatch, configure ALTIS_DISPATCH_TOKEN on the production Vercel deployment only, with Actions write on this single repository. Keep owner keys and credentials out of the repository. The production host, repository ID, workflow path and original signing certificate are pinned.

## Deploy on Vercel

Import the repository as a project with root directory `./`, framework **Other**, and no build step. Serve the repository root. Keep the install command from vercel.json so the Node functions can load the runtime cache SDK. No database credentials are required for estimated traffic. Use HTTPS for GPS, camera and offline support. For a static launcher preview without server functions use `python -m http.server 8000 --bind 127.0.0.1` and visit `http://localhost:8000`.

The current APK size and SHA-256 digest are in [updates.json](updates.json). The installer is deliberately excluded from the offline browser cache.

Inter is bundled with its [font license](assets/Inter-LICENSE.txt). Toyota and Suzuki marks come from Simple Icons. Car artwork is illustrative. This independent beta is unaffiliated with Toyota or Suzuki.
