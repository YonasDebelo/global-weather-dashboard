# Global Weather Dashboard

A client-side weather dashboard built with HTML5, CSS3, and modular vanilla JavaScript (ES modules). The application retrieves real-time geocoding and meteorological data from Open-Meteo and pairs it with an interactive Leaflet map featuring OpenStreetMap base tiles and RainViewer historical precipitation radar playback.

Its primary purpose is to provide a responsive, single-page interface for searching cities worldwide, inspecting current conditions, reviewing a seven-day forecast and daily highlights, and exploring location-centered weather radar overlays.

---

## Screenshots

### Desktop Overview (Default Startup — New York)
![Global Weather Dashboard desktop overview showing New York current weather, 7-day forecast, highlights, and interactive map](screenshots/dashboard-desktop.png)

### Desktop Weather Details (City Search — London)
![Global Weather Dashboard showing London weather details, 7-day forecast, and six highlight cards](screenshots/weather-details.png)

### Interactive Weather Map & RainViewer Radar Playback
![Interactive Leaflet weather map with active RainViewer precipitation radar overlay, playback controls, UTC timestamp, and legend](screenshots/radar-map.png)

### Mobile Responsive Layout (390×844)
![Global Weather Dashboard mobile layout at 390x844 showing top navigation bar, current weather card, and forecast](screenshots/dashboard-mobile.png)

---

## Features

- **City search:** Searches locations by name via the Open-Meteo Geocoding API (`count=5`, English results), displays matching suggestions with city, administrative region, and country details, and loads **New York, United States** automatically on startup.
- **Current weather information:** Displays location name, country, local calendar date, 12-hour local time, WMO weather condition label and icon, current temperature (`°C`), apparent ("feels like") temperature, relative humidity (`%`), 10 m wind speed (`km/h`), and hourly visibility (`km`) matched to the current observation time.
- **Seven-day weather forecast:** Renders seven chronologically ordered daily forecast rows showing weekday, short date, condition icon, WMO condition description, and daily high/low temperatures (`°C`).
- **Weather highlights:** Displays six summary cards for **Daily Maximum UV Index** (with exposure category), **Wind Status**, **Humidity**, **Atmospheric Pressure** (`hPa`), **Sunrise & Sunset** (with calculated daylight duration), and **Visibility**.
- **Interactive map:** Embeds a Leaflet map centered on the active location with OpenStreetMap base tiles, zoom controls (levels 3–18), a location marker with popup and accessible labels, and automatic container resize handling via `ResizeObserver`.
- **Weather radar visualization and playback:** Switches between **Base map** and **Weather radar** layers, fetches RainViewer radar metadata (`radar.past`), overlays semi-transparent precipitation tiles with an intensity legend (Light, Moderate, and Heavy rain), and provides **Previous frame**, **Play** / **Pause** (500 ms interval), **Next frame**, timeline range scrubbing, and UTC frame timestamps.
- **Loading and error handling:** Displays inline loading indicators, error alerts, and map status messages; aborts superseded radar metadata requests; ignores out-of-order async responses using sequence counters; and falls back to `"N/A"` or `"unavailable"` labels when optional data fields are missing or invalid.
- **Responsive interface:** Uses CSS Grid and Flexbox with glassmorphic styling across desktop, tablet, and mobile breakpoints (`1300px`, `1160px`, `1050px`, `640px`, and `420px`) as well as `@media (prefers-reduced-motion: reduce)` support.

---

## Technologies

Confirmed directly in the project source code:

- **HTML5** — Semantic layout, `<time>` metadata, and ARIA attributes/live regions (`index.html`).
- **CSS3** — Custom properties, CSS Grid, Flexbox, `backdrop-filter` glassmorphism, responsive media queries, and reduced-motion rules (`css/styles.css`).
- **Vanilla JavaScript (ES Modules)** — Modular client-side architecture loaded via `<script type="module">` using `fetch`, `URLSearchParams`, `Intl.DateTimeFormat`, `Intl.NumberFormat`, `AbortController`, and `ResizeObserver`.
- **Open-Meteo APIs** — Geocoding API and Weather Forecast API.
- **Leaflet (`1.9.4`)** — Interactive map library loaded via `unpkg.com` CDN with Subresource Integrity (SRI).
- **OpenStreetMap** — Base map raster tile layer.
- **RainViewer** — Weather Maps JSON metadata and historical precipitation radar tile overlay.
- **Font Awesome** — Weather and UI iconography loaded via Font Awesome Kit.

---

## Project Structure

```text
weather-dashboard/
├── index.html                  # Main HTML document, semantic dashboard layout, CDN assets, module entry
├── css/
│   └── styles.css              # Design tokens, glassmorphic styles, icon styling, responsive breakpoints
├── images/
│   ├── dark_cloud.avif         # Cloud image asset
│   └── profile.jpg             # Profile avatar rendered in the navigation bar
├── js/
│   ├── main.js                 # Main application controller, startup load, search/selection event handlers
│   ├── config.js               # Placeholder configuration module (currently empty)
│   ├── api/
│   │   ├── geocodingApi.js     # Open-Meteo Geocoding API client (searchLocations)
│   │   └── weatherApi.js       # Open-Meteo Forecast API client (getWeatherByCoordinates)
│   ├── services/
│   │   └── weatherService.js   # Validation and normalization layer (findLocations, getWeatherForLocation)
│   ├── state/
│   │   └── weatherState.js     # Shared application state object and state mutator helpers
│   ├── utils/
│   │   └── dashboardUI.js      # DOM rendering, WMO code mapping, date/time/visibility formatting, UI feedback
│   ├── map/
│   │   └── weatherMap.js       # Leaflet map setup, marker updates, RainViewer radar fetching and playback
│   ├── testGeocoding.js        # Manual console check script for geocodingApi
│   ├── testWeather.js          # Manual console check script for weatherApi
│   ├── testWeatherService.js   # Manual console check script for weatherService
│   ├── testWeatherState.js     # Manual console check script for weatherState
│   ├── testUI.js               # Manual render check script for dashboardUI
│   └── testMain.js             # Manual console integration script for main.js handlers
├── screenshots/                # Genuine browser-captured screenshots of the running application
│   ├── dashboard-desktop.png
│   ├── weather-details.png
│   ├── radar-map.png
│   └── dashboard-mobile.png
├── .gitignore
└── README.md
```

---

## Architecture

The application follows a layered client-side ES module architecture orchestrated by `js/main.js`.

### Data Flow & Module Responsibilities

1. **Initialization & Controller (`js/main.js`):** On page load, `main.js` binds `#search-form` and `#location-results` listeners, initializes the Leaflet map (`initializeWeatherMap()`), and triggers `initializeDefaultLocation()` to load New York, United States.
2. **Stage A — Location Search (`handleCitySearch`):** Submitting a city name increments `requestSequence`, sets loading state in `weatherState`, and calls `findLocations(city)` in `weatherService.js`, which delegates to `searchLocations(city)` in `geocodingApi.js` and filters for valid coordinate-bearing location objects. Results are stored in `weatherState.locations` and rendered as interactive suggestion buttons by `renderLocationSuggestions()`.
3. **Stage B — Weather & Map Update (`handleLocationSelection`):** Clicking a suggestion triggers `getWeatherForLocation(location)` in `weatherService.js`, which calls `getWeatherByCoordinates()` in `weatherApi.js` and verifies the returned `current` object and coordinates. Once resolved (and confirmed not stale via `requestSequence`), `main.js` updates `weatherState`, calls `updateWeatherMap()` to move the marker and re-center Leaflet, and invokes `dashboardUI.js` functions (`renderLocation`, `renderCurrentWeather`, `renderWeatherDetails`, `renderWeatherHighlights`, `renderDailyForecast`, and `announceWeatherUpdate`).
4. **Map & Radar Integration (`js/map/weatherMap.js`):** Manages the Leaflet map instance, OpenStreetMap base layer, and `ResizeObserver` sizing independently from the weather API flow. Toggling **Weather radar** cancels any in-flight radar metadata request via `AbortController`, fetches RainViewer frame paths, validates HTTPS origins and frame entries, and manages playback timers (`500 ms`) and timeline scrubbing while keeping base map usability intact if radar requests or tiles fail.

```mermaid
flowchart TD
    User["User Interaction / Startup"] --> Main["js/main.js<br/>(Controller & Sequence Guards)"]
    Main --> Service["js/services/weatherService.js<br/>(Validation & Normalization)"]
    Service --> GeoAPI["js/api/geocodingApi.js<br/>(Open-Meteo Geocoding)"]
    Service --> WeatherAPI["js/api/weatherApi.js<br/>(Open-Meteo Forecast)"]
    Main --> State["js/state/weatherState.js<br/>(Shared App State)"]
    Main --> UI["js/utils/dashboardUI.js<br/>(DOM Rendering & Formatting)"]
    Main --> Map["js/map/weatherMap.js<br/>(Leaflet, OSM & RainViewer Radar)"]
    GeoAPI -.-> OMGeo["Open-Meteo Geocoding API"]
    WeatherAPI -.-> OMForecast["Open-Meteo Forecast API"]
    Map -.-> OSM["OpenStreetMap Tiles"]
    Map -.-> RV["RainViewer API & Radar Tiles"]
```

---

## API and Data Sources

| Service | Purpose in Application | Official Documentation |
| --- | --- | --- |
| **Open-Meteo Geocoding API** | Searches city names (`count=5`, `language=en`) and returns coordinates, countries, administrative areas, and timezones. | [Open-Meteo Geocoding Docs](https://open-meteo.com/en/docs/geocoding-api) |
| **Open-Meteo Weather Forecast API** | Provides current conditions (`temperature_2m`, `relative_humidity_2m`, `apparent_temperature`, `weather_code`, `wind_speed_10m`, `surface_pressure`), hourly `visibility` and `uv_index`, and 7-day `daily` forecasts (`weather_code`, `temperature_2m_max`, `temperature_2m_min`, `uv_index_max`, `sunrise`, `sunset`). | [Open-Meteo Forecast Docs](https://open-meteo.com/en/docs) |
| **Leaflet** | Client-side interactive map engine (`1.9.4`) rendering layers, markers, popups, and zoom controls. | [Leaflet Documentation](https://leafletjs.com/) |
| **OpenStreetMap** | Supplies base map raster tiles (`https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`). | [OpenStreetMap Copyright](https://www.openstreetmap.org/copyright) |
| **RainViewer Weather Maps API** | Supplies `weather-maps.json` metadata (`radar.past` frames) and 256 px PNG precipitation radar overlay tiles (`maxNativeZoom: 7`). | [RainViewer API Docs](https://www.rainviewer.com/api.html) |

> **Note:** API licensing, attribution terms, rate limits, and commercial-use requirements for third-party providers have not been independently verified for production use. Review each provider's current documentation and terms before deploying publicly or at scale.

---

## Running the Project Locally

This is a static frontend application with no `package.json`, build step, or local package dependencies to install.

### Requirements

- A modern web browser with ES module support.
- An active internet connection (required for Open-Meteo APIs, RainViewer radar, OpenStreetMap tiles, Leaflet CDN, and Font Awesome Kit).
- A local HTTP server. Opening `index.html` directly via `file://` will fail to load `<script type="module" src="js/main.js">` due to browser CORS restrictions on ES modules.

### Option 1: VS Code Live Server (Recommended)

1. Open the `weather-dashboard` folder in Visual Studio Code.
2. Install/enable the **Live Server** extension if not already installed.
3. Open `index.html` and click **Go Live** in the VS Code status bar (or right-click `index.html` and select **Open with Live Server**).
4. View the application in your browser at the local address provided by Live Server (typically `http://127.0.0.1:5500/`).

### Option 2: Any Local Static File Server

Serve the repository root over HTTP using an already-installed runtime on your machine (for example, `npx serve .` if Node.js is available, or `python -m http.server 8000` if Python is available), then open the corresponding `http://localhost:<port>/` URL in your browser.

---

## Testing and Verification

The project has undergone manual browser integration and regression checks covering:

- New York startup loading behavior.
- Searches and location selection for **London**, **Addis Ababa**, **Tokyo**, and **Paris**.
- Simulated API HTTP `503` and network failures.
- Stale weather and geocoding request handling across rapid sequential searches.
- Missing-data and invalid-field fallback behavior.
- Weather, highlight, and 7-day forecast data semantics.
- Map interaction, zoom, resize handling, and marker/popup updates.
- RainViewer radar frame loading, playback controls, timeline scrubbing, and failure fallback.
- Responsive layouts across viewports: `1440×900`, `1280×800`, `768×1024`, `390×844`, and `320×700`.
- Keyboard navigation, `:focus-visible` outlines, and `prefers-reduced-motion` checks.
- JavaScript syntax checks across 14 JavaScript files.

The `js/test*.js` files included in the repository are manual console/module check scripts used during development rather than an automated test suite.

### Verification Limitations

- There is **no assertion-based automated test suite** (unit, integration, or end-to-end).
- **Screen-reader testing was not performed.**
- **Comprehensive cross-browser and physical-device testing was not performed.**

---

## Current Status

Global Weather Dashboard is a **completed, manually tested client-side browser application** subject to the verification limitations listed above. It is intended for local execution and portfolio demonstration and is not currently hosted on a verified live deployment.

---

## Future Improvements

Potential next steps (not currently implemented):

- **Automated test suite:** Add unit, integration, and browser E2E tests (with mocked API responses) to validate geocoding, weather normalization, race-condition handling, and UI rendering automatically.
- **Interactive utility controls:** Wire up functionality for the static header/sidebar UI elements (saved locations panel, settings such as `°C`/`°F` and `km/h`/`mph` unit switching, and the sidebar refresh action).
- **Browser geolocation:** Offer an optional "Use my current location" lookup using the browser Geolocation API.
- **Offline resilience and self-hosted assets:** Cache recent forecasts in `localStorage` and bundle map/icon dependencies locally rather than relying solely on external CDNs.
- **Accessibility and cross-browser QA:** Perform formal screen-reader testing (NVDA/VoiceOver) and verification across additional browsers and physical mobile devices.
