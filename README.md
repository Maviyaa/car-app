# Altis Studio

An interactive web demo of a 2015 Corolla Altis dashboard. Open **Test car** to animate the four doors, trunk, bonnet and headlights. Try **Apps → Engine**, **Tyres** or **Parking**, then tap **Test** for sample readings.

## Deploy on Vercel

1. In Vercel, choose **Add New → Project** and import `Maviyaa/car-app`.
2. Keep the root directory at `./` and the framework preset at **Other**. Leave the build and install commands empty. Serve the repository root.
3. Select **Deploy** and open the HTTPS URL. No environment variables or API keys are required.

## Try it on a phone

- Choose **Apps → Install app** to add the demo to a supported home screen. In Safari on iOS use **Share → Add to Home Screen**.
- Tap **Enable GPS** and grant location access. For the moving map, open **Maps → Use live map**. Location quality and speed depend on the device. The map requests tiles for the visible area from OpenStreetMap.
- Live weather is optional. Open-Meteo receives the selected city's coordinates. The camera preview requests video only after **Start camera**. It does not record video.
- Preferences use tab-scoped session storage. The service worker caches the dashboard for offline use after a successful first load. Map tiles, weather and streaming audio need connectivity.

The browser demo has no connection to vehicle electronics. Its test gauges, parking distances and body signals are simulated. Android system controls and phone projection require a compatible head unit and the separate Android app. Use the vehicle's own instruments, mirrors and factory camera.

## Run locally

From the repository root, run `python -m http.server 8000 --bind 127.0.0.1` and visit `http://localhost:8000`. Use HTTPS outside localhost for camera, location and installation. When changing shell assets, change the cache version in `sw.js` to refresh installed copies.

Inter is bundled with its [font license](assets/Inter-LICENSE.txt). The Toyota mark is sourced from Simple Icons. This is an independent demo, unaffiliated with Toyota.
