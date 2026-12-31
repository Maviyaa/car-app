# Altis Studio 1.4 Beta

Choose a 2015 Toyota Corolla Altis or a Pakistan Suzuki Alto AGS. Pick a colour and variant, then select **Preview dashboard**. The year and trim of the Alto can stay unspecified. Driver name and plate are optional.

## One Android installer

Both cars use [the same signed APK](downloads/Altis-Studio.apk). It requires Android 6 or later, a compatible current Android System WebView and permission to install apps on the head unit. It runs directly on Android. Android Auto and CarPlay projection cannot install this app.

1. Park the car and install the APK using the head unit's file manager. Restore any temporary installation permission afterwards.
2. Open **Altis Studio** as an ordinary app. Select the car and tap **Start launcher**. The app remembers your choice. Use **Apps → My car** to switch later.
3. Check the factory reverse camera, sound, steering controls, GPS, display size and startup speed before considering a change of default Home app. Keep the original launcher installed. If anything important stops working, keep the factory Home app selected.

You can also set up your car on the website. Pick **Free Android APK → Save car profile** and copy the JSON file and APK to USB. On the head unit choose **Import profile**, check the details and confirm. Android browsers can send the same selection to an installed copy through **Open in installed app**. A profile includes any name and plate you enter. Share just the APK with other drivers.

## Try the controls

- Select **Test car** on the web or **Vehicle → Test display** on Android to simulate all four doors, the trunk or hatch, bonnet and lights. **Apps → Engine**, **Tyres** and **Parking** each have a test mode.
- Tap **Enable GPS** and grant location access. **Maps → Use live map** requests map tiles for the visible area from OpenStreetMap. Optional weather requests the selected city's coordinates from Open-Meteo. The camera preview starts only on request.
- The browser demo has no vehicle connection. Live readings in the APK depend on the head unit, permissions and a compatible read-only data source. Choosing a car changes the graphics and preferences. It cannot add sensors or unlock vendor camera feeds. Use the original instruments, mirrors and factory camera.

The web demo stores settings for the current browser tab. **Apps → Install web demo** adds the browser version to a supported device. After the first successful load, the browser can reopen the dashboard offline. The APK download, web audio, live map and weather require connectivity. The APK bundles its dashboard, vehicle graphics and three music tracks.

## Deploy on Vercel

Import the repository as a project with root directory `./`, framework **Other**, and empty build and install commands. Serve the repository root. No API keys or environment variables are required. Use HTTPS for GPS, camera and offline support. For a local preview use `python -m http.server 8000 --bind 127.0.0.1` and visit `http://localhost:8000`.

The APK's SHA-256 digest is `e5c23bd19fc26a499bae302a9e9c4120a4b3459aaaa9f983fea17ba18de2e800`. The installer is deliberately excluded from the offline browser cache.

Inter is bundled with its [font license](assets/Inter-LICENSE.txt). Toyota and Suzuki marks come from Simple Icons. Car artwork is illustrative. This independent beta is unaffiliated with Toyota or Suzuki.
