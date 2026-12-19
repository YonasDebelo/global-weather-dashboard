const DEFAULT_LOCATION = {
  name: "New York",
  coordinates: [40.7128, -74.006]
};

const RAINVIEWER_METADATA_URL =
  "https://api.rainviewer.com/public/weather-maps.json";
const RAINVIEWER_COLOR_SCHEME = 2;
const RAINVIEWER_TILE_SIZE = 256;
const RAINVIEWER_MAX_NATIVE_ZOOM = 7;
const MAP_MIN_ZOOM = 3;
const MAP_MAX_ZOOM = 18;
const LOCATION_COORDINATE_TOLERANCE = 1e-6;

let weatherMap;
let weatherMarker;
let radarLayer;
let layerSelectionSequence = 0;
let radarMetadataController;
let activeRadarTilePrefix;
let radarTileErrorReported = false;
let mapResizeObserver;
let mapResizeFrame = null;
const radarAnimation = {
  host: null,
  frames: [],
  currentIndex: -1,
  isPlaying: false,
  timer: null
};

function getMapControls() {
  const baseMapButton = document.getElementById("base-map-button");
  const weatherRadarButton = document.getElementById("weather-radar-button");
  const status = document.getElementById("map-status");
  const playbackControls = document.getElementById("radar-playback-controls");
  const previousFrameButton = document.getElementById("radar-previous-frame");
  const playButton = document.getElementById("radar-play");
  const pauseButton = document.getElementById("radar-pause");
  const nextFrameButton = document.getElementById("radar-next-frame");
  const timeline = document.getElementById("radar-timeline");
  const frameTimestamp = document.getElementById("radar-frame-timestamp");

  if (
    !baseMapButton ||
    !weatherRadarButton ||
    !status ||
    !playbackControls ||
    !previousFrameButton ||
    !playButton ||
    !pauseButton ||
    !nextFrameButton ||
    !timeline ||
    !frameTimestamp
  ) {
    throw new Error("Cannot initialize map controls: required map controls were not found.");
  }

  return {
    baseMapButton,
    weatherRadarButton,
    status,
    playbackControls,
    previousFrameButton,
    playButton,
    pauseButton,
    nextFrameButton,
    timeline,
    frameTimestamp
  };
}

function setActiveMapButton(activeButton, inactiveButton) {
  activeButton.classList.add("is-active");
  activeButton.setAttribute("aria-pressed", "true");
  inactiveButton.classList.remove("is-active");
  inactiveButton.setAttribute("aria-pressed", "false");
}

function setMapStatus(statusElement, message, isError = false) {
  statusElement.textContent = message;
  statusElement.classList.toggle("is-error", isError);
  statusElement.hidden = message.length === 0;
}

function createPopupContent(name) {
  const content = document.createElement("span");
  content.textContent = name;
  return content;
}

function parseRadarMetadata(metadata) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    throw new Error("RainViewer returned invalid metadata.");
  }

  if (typeof metadata.host !== "string" || !metadata.host.trim()) {
    throw new Error("RainViewer metadata is missing its tile host.");
  }

  let host;

  try {
    const parsedHost = new URL(metadata.host);
    if (parsedHost.protocol !== "https:") {
      throw new Error("RainViewer tile host must use HTTPS.");
    }
    host = parsedHost.origin;
  } catch (error) {
    throw new Error(`RainViewer metadata contains an invalid tile host: ${error.message}`);
  }

  const pastFrames = metadata.radar && metadata.radar.past;
  if (!Array.isArray(pastFrames) || pastFrames.length === 0) {
    throw new Error("RainViewer returned no past radar frames.");
  }

  const validFrames = pastFrames.filter(frame =>
    frame &&
    typeof frame === "object" &&
    Number.isSafeInteger(frame.time) &&
    frame.time > 0 &&
    Number.isFinite(new Date(frame.time * 1000).getTime()) &&
    typeof frame.path === "string" &&
    frame.path.trim().startsWith("/") &&
    !frame.path.trim().startsWith("//") &&
    !/[?#]/.test(frame.path.trim())
  );

  if (validFrames.length !== pastFrames.length) {
    console.warn("RainViewer metadata contained invalid radar frames; ignoring them.");
  }

  if (validFrames.length === 0) {
    throw new Error("RainViewer metadata contains no valid radar frames.");
  }

  return {
    host,
    frames: validFrames
      .map(frame => ({
        time: frame.time,
        path: frame.path.trim().replace(/\/+$/, "")
      }))
      .sort((first, second) => first.time - second.time)
  };
}

async function requestRadarMetadata(signal) {
  let response;

  try {
    response = await fetch(RAINVIEWER_METADATA_URL, { signal });
  } catch (error) {
    throw new Error(`RainViewer metadata request failed: ${error.message}`);
  }

  if (!response.ok) {
    throw new Error(
      `RainViewer metadata request failed with HTTP ${response.status}.`
    );
  }

  let metadata;

  try {
    metadata = await response.json();
  } catch (error) {
    throw new Error(`RainViewer returned invalid JSON: ${error.message}`);
  }

  return parseRadarMetadata(metadata);
}

function getRadarTileUrl(host, frame) {
  return (
    `${host}${frame.path}/${RAINVIEWER_TILE_SIZE}` +
    `/{z}/{x}/{y}/${RAINVIEWER_COLOR_SCHEME}/1_0.png`
  );
}

function getRadarTileUrlPrefix(tileUrl) {
  const zoomPathIndex = tileUrl.indexOf("/{z}/");
  return zoomPathIndex === -1
    ? tileUrl
    : tileUrl.slice(0, zoomPathIndex + 1);
}

function createRadarLayer(leaflet, tileUrl, statusElement) {
  return leaflet.tileLayer(tileUrl, {
    attribution:
      'Radar data &copy; <a href="https://www.rainviewer.com/">RainViewer</a>',
    opacity: 0.65,
    tileSize: RAINVIEWER_TILE_SIZE,
    maxNativeZoom: RAINVIEWER_MAX_NATIVE_ZOOM,
    maxZoom: MAP_MAX_ZOOM
  }).on("tileerror", event => {
    const tileUrl = event.tile && event.tile.src;

    if (
      radarTileErrorReported ||
      !weatherMap ||
      !weatherMap.hasLayer(radarLayer) ||
      !tileUrl ||
      !activeRadarTilePrefix ||
      !tileUrl.startsWith(activeRadarTilePrefix)
    ) {
      return;
    }

    radarTileErrorReported = true;
    setMapStatus(
      statusElement,
      "Some RainViewer radar tiles failed to load. The base map remains usable; transparent tiles alone are not treated as errors.",
      true
    );
  });
}

function formatRadarTimestamp(timestamp) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC"
  }).format(new Date(timestamp * 1000)) + " UTC";
}

function isRadarLayerActive() {
  return Boolean(radarLayer && weatherMap && weatherMap.hasLayer(radarLayer));
}

function updateRadarPlaybackControls(controls) {
  const {
    playbackControls,
    previousFrameButton,
    playButton,
    pauseButton,
    nextFrameButton,
    timeline,
    frameTimestamp
  } = controls;
  const hasFrames = radarAnimation.frames.length > 0;
  const canNavigate = isRadarLayerActive() && radarAnimation.frames.length > 1;

  playbackControls.hidden = !hasFrames;
  timeline.max = String(Math.max(0, radarAnimation.frames.length - 1));
  timeline.value = String(Math.max(0, radarAnimation.currentIndex));

  if (hasFrames) {
    const frame = radarAnimation.frames[radarAnimation.currentIndex];
    const timestamp = formatRadarTimestamp(frame.time);
    frameTimestamp.textContent = timestamp;
    timeline.setAttribute("aria-valuetext", timestamp);
  } else {
    frameTimestamp.textContent = "Radar timeline unavailable";
    timeline.removeAttribute("aria-valuetext");
  }

  previousFrameButton.disabled = !canNavigate;
  playButton.disabled = !canNavigate || radarAnimation.isPlaying;
  pauseButton.disabled = !isRadarLayerActive() || !radarAnimation.isPlaying;
  nextFrameButton.disabled = !canNavigate;
  timeline.disabled = !canNavigate;
}

function selectRadarFrame(index, controls) {
  if (
    !radarLayer ||
    radarAnimation.frames.length === 0 ||
    !Number.isInteger(index)
  ) {
    return;
  }

  const frameCount = radarAnimation.frames.length;
  radarAnimation.currentIndex = ((index % frameCount) + frameCount) % frameCount;
  const frame = radarAnimation.frames[radarAnimation.currentIndex];
  const tileUrl = getRadarTileUrl(radarAnimation.host, frame);

  activeRadarTilePrefix = getRadarTileUrlPrefix(tileUrl);
  radarLayer.setUrl(tileUrl);
  updateRadarPlaybackControls(controls);
}

function stopRadarPlayback(controls) {
  if (radarAnimation.timer !== null) {
    clearInterval(radarAnimation.timer);
    radarAnimation.timer = null;
  }

  radarAnimation.isPlaying = false;
  updateRadarPlaybackControls(controls);
}

function startRadarPlayback(controls) {
  if (
    radarAnimation.isPlaying ||
    !isRadarLayerActive() ||
    radarAnimation.frames.length < 2
  ) {
    return;
  }

  const shouldMoveFocus = controls.playButton.matches(":focus");
  radarAnimation.isPlaying = true;
  updateRadarPlaybackControls(controls);
  if (shouldMoveFocus) {
    controls.pauseButton.focus();
  }
  setMapStatus(controls.status, "Historical radar playback is playing.");

  radarAnimation.timer = setInterval(() => {
    if (!isRadarLayerActive()) {
      stopRadarPlayback(controls);
      return;
    }

    selectRadarFrame(radarAnimation.currentIndex + 1, controls);
  }, 500);
}

function moveRadarFrame(offset, controls) {
  if (!isRadarLayerActive() || radarAnimation.frames.length < 2) {
    return;
  }

  stopRadarPlayback(controls);
  selectRadarFrame(radarAnimation.currentIndex + offset, controls);
  setMapStatus(controls.status, "Historical radar playback is paused.");
}

async function activateWeatherRadar(leaflet, controls) {
  const { baseMapButton, weatherRadarButton, status } = controls;
  const activationId = ++layerSelectionSequence;
  const radarWasActive = radarLayer && weatherMap.hasLayer(radarLayer);
  stopRadarPlayback(controls);

  if (radarMetadataController) {
    radarMetadataController.abort();
  }

  const controller = new AbortController();
  radarMetadataController = controller;
  setMapStatus(
    status,
    radarWasActive
      ? "Refreshing RainViewer radar..."
      : "Loading RainViewer radar..."
  );

  try {
    const metadata = await requestRadarMetadata(controller.signal);
    if (activationId !== layerSelectionSequence) {
      return;
    }

    if (radarMetadataController === controller) {
      radarMetadataController = null;
    }

    radarAnimation.host = metadata.host;
    radarAnimation.frames = metadata.frames;
    radarAnimation.currentIndex = 0;
    const initialFrame = radarAnimation.frames[radarAnimation.currentIndex];
    const tileUrl = getRadarTileUrl(radarAnimation.host, initialFrame);
    activeRadarTilePrefix = getRadarTileUrlPrefix(tileUrl);
    radarTileErrorReported = false;

    if (!radarLayer) {
      radarLayer = createRadarLayer(leaflet, tileUrl, status);
    } else {
      radarLayer.setUrl(tileUrl);
    }

    if (!weatherMap.hasLayer(radarLayer)) {
      radarLayer.addTo(weatherMap);
    }

    setActiveMapButton(weatherRadarButton, baseMapButton);
    updateRadarPlaybackControls(controls);
    setMapStatus(
      status,
      radarAnimation.frames.length === 1
        ? "RainViewer radar layer is active. Only one historical frame is available."
        : "RainViewer radar layer is active."
    );
  } catch (error) {
    if (activationId !== layerSelectionSequence) {
      return;
    }

    if (radarMetadataController === controller) {
      radarMetadataController = null;
    }

    if (radarLayer && weatherMap.hasLayer(radarLayer)) {
      setActiveMapButton(weatherRadarButton, baseMapButton);
      updateRadarPlaybackControls(controls);
      setMapStatus(
        status,
        `Radar metadata refresh failed; keeping the previous overlay. ${error.message}`,
        true
      );
      return;
    }

    setActiveMapButton(baseMapButton, weatherRadarButton);
    updateRadarPlaybackControls(controls);
    setMapStatus(status, error.message, true);
  }
}

function initializeMapControls(leaflet, controls) {
  const {
    baseMapButton,
    weatherRadarButton,
    status,
    previousFrameButton,
    playButton,
    pauseButton,
    nextFrameButton,
    timeline
  } = controls;

  setActiveMapButton(baseMapButton, weatherRadarButton);
  setMapStatus(status, "");
  updateRadarPlaybackControls(controls);

  baseMapButton.addEventListener("click", () => {
    layerSelectionSequence += 1;
    stopRadarPlayback(controls);
    if (radarMetadataController) {
      radarMetadataController.abort();
      radarMetadataController = null;
    }
    if (radarLayer && weatherMap.hasLayer(radarLayer)) {
      weatherMap.removeLayer(radarLayer);
    }
    setActiveMapButton(baseMapButton, weatherRadarButton);
    updateRadarPlaybackControls(controls);
    setMapStatus(status, "");
  });

  weatherRadarButton.addEventListener("click", () => {
    activateWeatherRadar(leaflet, controls);
  });

  playButton.addEventListener("click", () => startRadarPlayback(controls));
  pauseButton.addEventListener("click", () => {
    if (radarAnimation.isPlaying) {
      const shouldMoveFocus = pauseButton.matches(":focus");
      stopRadarPlayback(controls);
      if (shouldMoveFocus) {
        playButton.focus();
      }
      setMapStatus(status, "Historical radar playback is paused.");
    }
  });
  previousFrameButton.addEventListener("click", () => {
    moveRadarFrame(-1, controls);
  });
  nextFrameButton.addEventListener("click", () => {
    moveRadarFrame(1, controls);
  });
  timeline.addEventListener("input", () => {
    if (!isRadarLayerActive()) {
      return;
    }

    const selectedIndex = Number(timeline.value);
    stopRadarPlayback(controls);
    selectRadarFrame(selectedIndex, controls);
    setMapStatus(status, "Historical radar playback is paused.");
  });
}

function observeMapResize(mapContainer) {
  if (mapResizeObserver) {
    return;
  }

  if (typeof ResizeObserver !== "function") {
    console.warn(
      "ResizeObserver is unavailable; the weather map cannot automatically adapt to container resizing."
    );
    return;
  }

  mapResizeObserver = new ResizeObserver(entries => {
    if (!entries.some(entry => entry.target === mapContainer)) {
      return;
    }

    if (mapResizeFrame !== null) {
      return;
    }

    mapResizeFrame = requestAnimationFrame(() => {
      mapResizeFrame = null;
      weatherMap.invalidateSize({ pan: false, debounceMoveend: true });
    });
  });

  mapResizeObserver.observe(mapContainer);
}

export function initializeWeatherMap() {
  if (typeof document === "undefined") {
    throw new Error("Cannot initialize the weather map without a browser document.");
  }

  const mapContainer = document.getElementById("weather-map");

  if (!mapContainer) {
    throw new Error("Cannot initialize the weather map: #weather-map was not found.");
  }

  const leaflet = globalThis.L;

  if (!leaflet) {
    throw new Error("Cannot initialize the weather map: Leaflet is not available.");
  }

  const controls = getMapControls();

  if (weatherMap) {
    return weatherMap;
  }

  weatherMap = leaflet
    .map(mapContainer, {
      minZoom: MAP_MIN_ZOOM,
      maxZoom: MAP_MAX_ZOOM
    })
    .setView(DEFAULT_LOCATION.coordinates, 12);

  leaflet
    .tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
    })
    .addTo(weatherMap);

  weatherMarker = leaflet
    .marker(DEFAULT_LOCATION.coordinates, {
      alt: `Weather location: ${DEFAULT_LOCATION.name}`,
      title: `Weather location: ${DEFAULT_LOCATION.name}`
    })
    .addTo(weatherMap)
    .bindPopup(createPopupContent(DEFAULT_LOCATION.name));

  observeMapResize(mapContainer);
  initializeMapControls(leaflet, controls);

  return weatherMap;
}

export function updateWeatherMap(location) {
  if (
    !location ||
    !Number.isFinite(location.latitude) ||
    !Number.isFinite(location.longitude) ||
    location.latitude < -90 ||
    location.latitude > 90 ||
    location.longitude < -180 ||
    location.longitude > 180
  ) {
    throw new Error(
      "Cannot update the weather map: location must have valid geographic coordinates."
    );
  }

  if (typeof location.name !== "string" || !location.name.trim()) {
    throw new Error("Cannot update the weather map: location must have a name.");
  }

  if (!weatherMap || !weatherMarker) {
    throw new Error("Cannot update the weather map before it has been initialized.");
  }

  const coordinates = [location.latitude, location.longitude];
  const currentCoordinates = weatherMarker.getLatLng();
  const locationChanged =
    Math.abs(currentCoordinates.lat - location.latitude) >
      LOCATION_COORDINATE_TOLERANCE ||
    Math.abs(currentCoordinates.lng - location.longitude) >
      LOCATION_COORDINATE_TOLERANCE;

  weatherMarker.setLatLng(coordinates);
  weatherMarker.setPopupContent(createPopupContent(location.name));
  const markerLabel = `Weather location: ${location.name}`;
  weatherMarker.options.alt = markerLabel;
  weatherMarker.options.title = markerLabel;
  const markerElement = weatherMarker.getElement();

  if (markerElement) {
    markerElement.alt = markerLabel;
    markerElement.title = markerLabel;
  }

  if (locationChanged) {
    weatherMap.setView(coordinates, weatherMap.getZoom());
  }
}