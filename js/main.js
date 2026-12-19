
import {
  findLocations,
  getWeatherForLocation
} from "./services/weatherService.js";

import {
  weatherState,
  setSearchQuery,
  startLoading,
  setLocations,
  setSelectedLocation,
  setWeather,
  setError,
  finishLoading
} from "./state/weatherState.js";

import {
  renderCurrentWeather,
  renderLocation,
  announceWeatherUpdate,
  renderWeatherDetails,
  renderWeatherHighlights,
  renderDailyForecast,
  renderLocationSuggestions,
  clearLocationSuggestions,
  showLoading,
  hideLoading,
  showError,
  clearError,
  updateSearchInput
} from "./utils/dashboardUI.js";

import {
  initializeWeatherMap,
  updateWeatherMap
} from "./map/weatherMap.js";

let requestSequence = 0;
let searchInterfaceInitialized = false;

function renderDashboard(location, weather) {
  if (location) {
    renderLocation(location);
  }

  renderCurrentWeather(weather.current);
  renderWeatherDetails(weather);
  renderWeatherHighlights(weather);
  renderDailyForecast(weather);

  if (location) {
    announceWeatherUpdate(location);
  }
}

// STAGE A: Search for a city.
export async function handleCitySearch(city) {
  const requestId = ++requestSequence;

  setSearchQuery(city);
  setLocations([]);
  startLoading();

  try {
    const locations = await findLocations(city);

    if (requestId !== requestSequence) {
      return [];
    }

    setLocations(locations);

    return locations;

  } catch (error) {
    if (requestId === requestSequence) {
      setError(error.message);
    }

    return [];

  } finally {
    if (requestId === requestSequence) {
      finishLoading();
    }
  }
}


async function loadLocationSelection(location, requestId) {
  try {
    const result = await getWeatherForLocation(location);

    if (requestId !== requestSequence) {
      return null;
    }

    updateWeatherMap(result.location);
    setSelectedLocation(result.location);
    setWeather(result.weather);

    renderDashboard(result.location, result.weather);

    return result;
  } catch (error) {
    if (requestId === requestSequence) {
      setError(error.message);
    }

    return null;
  }
}


// STAGE B: Retrieve weather for a selected location.
export async function handleLocationSelection(location) {
  const requestId = ++requestSequence;

  startLoading();

  try {
    return await loadLocationSelection(location, requestId);
  } finally {
    if (requestId === requestSequence) {
      finishLoading();
    }
  }
}

async function initializeDefaultLocation() {
  const city = "New York";
  const requestId = ++requestSequence;

  setSearchQuery(city);
  setLocations([]);
  startLoading();
  clearError();
  clearLocationSuggestions();
  updateSearchInput(city);
  renderDashboard(null, { current: {}, daily: {} });
  showLoading("Loading New York weather...");

  try {
    const locations = await findLocations(city);

    if (requestId !== requestSequence) {
      return;
    }

    const location = locations.find(candidate =>
      candidate.name.trim().toLowerCase() === "new york" &&
      typeof candidate.country === "string" &&
      candidate.country.trim().toLowerCase() === "united states"
    );

    if (!location) {
      throw new Error(
        "Location search returned no New York, United States result."
      );
    }

    setLocations(locations);

    const result = await loadLocationSelection(location, requestId);

    if (requestId !== requestSequence) {
      return;
    }

    if (!result) {
      showError(weatherState.error || "Unable to load New York weather.");
      return;
    }

    clearError();
    updateSearchInput(result.location.name);
  } catch (error) {
    if (requestId === requestSequence) {
      setError(error.message);
      showError(error.message);
    }
  } finally {
    if (requestId === requestSequence) {
      finishLoading();
      hideLoading();
    }
  }
}

function initializeSearchInterface() {
  if (searchInterfaceInitialized || typeof document === "undefined") {
    return;
  }

  const searchForm = document.getElementById("search-form");
  const searchInput = document.getElementById("city-search");
  const locationResults = document.getElementById("location-results");

  if (!searchForm || !searchInput || !locationResults) {
    throw new Error(
      "Cannot initialize search: required search form elements were not found."
    );
  }

  searchInterfaceInitialized = true;
  let interfaceRequestSequence = 0;

  searchForm.addEventListener("submit", async event => {
    event.preventDefault();

    const city = searchInput.value.trim();

    const requestId = ++interfaceRequestSequence;

    clearError();
    clearLocationSuggestions();
    showLoading("Searching locations...");

    try {
      const locations = await handleCitySearch(city);

      if (requestId !== interfaceRequestSequence) {
        return;
      }

      hideLoading();

      if (locations.length === 0) {
        showError(weatherState.error || "No matching locations found.");
        return;
      }

      renderLocationSuggestions(locations);
    } catch (error) {
      if (requestId === interfaceRequestSequence) {
        hideLoading();
        showError(error.message);
      }
    }
  });

  locationResults.addEventListener("click", async event => {
    const clickedElement =
      event.target instanceof Element ? event.target : null;
    const suggestionElement =
      clickedElement?.closest("[data-location-index]");

    if (!suggestionElement || !locationResults.contains(suggestionElement)) {
      return;
    }

    const locationIndex = Number(
      suggestionElement.dataset.locationIndex
    );

    if (
      !Number.isInteger(locationIndex) ||
      locationIndex < 0 ||
      locationIndex >= weatherState.locations.length
    ) {
      return;
    }

    const location = weatherState.locations[locationIndex];
    const requestId = ++interfaceRequestSequence;

    clearError();
    updateSearchInput(location.name);
    searchInput.focus();
    clearLocationSuggestions();
    showLoading("Loading weather...");

    try {
      const result = await handleLocationSelection(location);

      if (requestId !== interfaceRequestSequence) {
        return;
      }

      hideLoading();

      if (!result) {
        showError(weatherState.error || "Unable to load weather.");
        return;
      }

      clearError();
      updateSearchInput(result.location.name);
    } catch (error) {
      if (requestId === interfaceRequestSequence) {
        hideLoading();
        showError(error.message);
      }
    }
  });
}

initializeSearchInterface();
initializeWeatherMap();
initializeDefaultLocation();
