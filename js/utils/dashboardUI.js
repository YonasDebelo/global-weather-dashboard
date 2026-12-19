function requireElement(id, action) {
  const element = document.getElementById(id);

  if (!element) {
    throw new Error(
      `Cannot ${action}: required element "#${id}" was not found.`
    );
  }

  return element;
}

function requireTarget(selector, action) {
  const element = document.querySelector(selector);

  if (!element) {
    throw new Error(
      `Cannot ${action}: required element "${selector}" was not found.`
    );
  }

  return element;
}

const WEATHER_CODE_DETAILS = new Map([
  [0, { condition: "Clear sky", icon: "fa-sun" }],
  [1, { condition: "Mainly clear", icon: "partly-cloudy" }],
  [2, { condition: "Partly cloudy", icon: "partly-cloudy" }],
  [3, { condition: "Overcast", icon: "fa-cloud" }],
  [45, { condition: "Fog", icon: "fa-smog" }],
  [48, { condition: "Depositing rime fog", icon: "fa-smog" }],
  [51, { condition: "Light drizzle", icon: "fa-cloud-rain" }],
  [53, { condition: "Moderate drizzle", icon: "fa-cloud-rain" }],
  [55, { condition: "Dense drizzle", icon: "fa-cloud-rain" }],
  [56, { condition: "Light freezing drizzle", icon: "fa-cloud-rain" }],
  [57, { condition: "Dense freezing drizzle", icon: "fa-cloud-rain" }],
  [61, { condition: "Slight rain", icon: "fa-cloud-rain" }],
  [63, { condition: "Moderate rain", icon: "fa-cloud-rain" }],
  [65, { condition: "Heavy rain", icon: "fa-cloud-showers-heavy" }],
  [66, { condition: "Light freezing rain", icon: "fa-cloud-rain" }],
  [67, { condition: "Heavy freezing rain", icon: "fa-cloud-showers-heavy" }],
  [71, { condition: "Slight snow fall", icon: "fa-snowflake" }],
  [73, { condition: "Moderate snow fall", icon: "fa-snowflake" }],
  [75, { condition: "Heavy snow fall", icon: "fa-snowflake" }],
  [77, { condition: "Snow grains", icon: "fa-snowflake" }],
  [80, { condition: "Slight rain showers", icon: "fa-cloud-rain" }],
  [81, { condition: "Moderate rain showers", icon: "fa-cloud-rain" }],
  [82, { condition: "Violent rain showers", icon: "fa-cloud-showers-heavy" }],
  [85, { condition: "Slight snow showers", icon: "fa-snowflake" }],
  [86, { condition: "Heavy snow showers", icon: "fa-snowflake" }],
  [95, { condition: "Thunderstorm", icon: "fa-cloud-bolt" }],
  [96, { condition: "Thunderstorm with slight hail", icon: "fa-cloud-bolt" }],
  [99, { condition: "Thunderstorm with heavy hail", icon: "fa-cloud-bolt" }]
]);

export function getWeatherConditionDescription(weatherCode) {
  return WEATHER_CODE_DETAILS.get(weatherCode)?.condition ||
    "Unknown weather conditions";
}

export function getWeatherIcon(weatherCode) {
  return WEATHER_CODE_DETAILS.get(weatherCode)?.icon || "fa-cloud";
}

function parseLocalDateTime(value) {
  if (typeof value !== "string") {
    return null;
  }

  const match = value.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/
  );

  if (!match) {
    return null;
  }

  const [, yearText, monthText, dayText, hourText, minuteText, secondText] =
    match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText || 0);

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return null;
  }

  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hour, minute, second, 0);

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return {
    date,
    dateText: `${yearText}-${monthText}-${dayText}`,
    timeText: `${hourText}:${minuteText}`,
    timestamp: date.getTime()
  };
}

function formatLocalDate(parsed) {
  if (!parsed) {
    return "N/A";
  }

  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC"
  }).format(parsed.date);
}

function formatLocalClock(parsed) {
  if (!parsed) {
    return null;
  }

  const [hourText, minuteText] = parsed.timeText.split(":");
  const hour = Number(hourText);
  const period = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;

  return `${displayHour}:${minuteText} ${period}`;
}

function renderLocalTime(element, value) {
  const parsed = parseLocalDateTime(value);
  element.textContent = formatLocalClock(parsed) || "N/A";

  if (parsed) {
    element.setAttribute("datetime", parsed.timeText);
  } else {
    element.removeAttribute("datetime");
  }
}

function findHourlyVisibility(weather) {
  const currentTime = parseLocalDateTime(weather?.current?.time);
  const hourlyTimes = weather?.hourly?.time;
  const hourlyVisibility = weather?.hourly?.visibility;

  if (
    !currentTime ||
    !Array.isArray(hourlyTimes) ||
    !Array.isArray(hourlyVisibility)
  ) {
    return null;
  }

  let selectedVisibility = null;
  let selectedTimestamp = -Infinity;
  const entryCount = Math.min(hourlyTimes.length, hourlyVisibility.length);

  for (let index = 0; index < entryCount; index += 1) {
    const hourlyTime = parseLocalDateTime(hourlyTimes[index]);
    const visibility = hourlyVisibility[index];

    if (
      hourlyTime &&
      hourlyTime.timestamp <= currentTime.timestamp &&
      hourlyTime.timestamp >= selectedTimestamp &&
      Number.isFinite(visibility) &&
      visibility >= 0
    ) {
      selectedVisibility = visibility;
      selectedTimestamp = hourlyTime.timestamp;
    }
  }

  return selectedVisibility;
}

function formatNumber(value, maximumFractionDigits = 1) {
  if (!Number.isFinite(value)) {
    return "N/A";
  }

  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits
  }).format(value);
}

function formatVisibility(weather) {
  const visibilityMeters = findHourlyVisibility(weather);

  return visibilityMeters === null
    ? "N/A"
    : `${formatNumber(visibilityMeters / 1000)} km`;
}

function formatDaylight(sunrise, sunset) {
  const sunriseTime = parseLocalDateTime(sunrise);
  const sunsetTime = parseLocalDateTime(sunset);

  if (
    !sunriseTime ||
    !sunsetTime ||
    sunriseTime.dateText !== sunsetTime.dateText ||
    sunsetTime.timestamp <= sunriseTime.timestamp
  ) {
    return "Daylight duration unavailable";
  }

  const durationMinutes = Math.round(
    (sunsetTime.timestamp - sunriseTime.timestamp) / 60000
  );
  const hours = Math.floor(durationMinutes / 60);
  const minutes = durationMinutes % 60;

  return `${hours} hours ${minutes} minutes of daylight`;
}

function parseForecastDate(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return null;
  }

  return parseLocalDateTime(`${value}T00:00`);
}

function formatForecastWeekday(date) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    timeZone: "UTC"
  }).format(date);
}

function formatForecastCalendarDate(date) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC"
  }).format(date);
}

function createForecastIcon(iconElement, icon, condition) {
  const replacement =
    icon === "partly-cloudy"
      ? document.createElement("span")
      : document.createElement("i");

  replacement.className =
    icon === "partly-cloudy"
      ? "forecast-icon forecast-icon--partly-cloudy"
      : `forecast-icon fa-solid ${icon}`;
  replacement.dataset.forecastField = "icon";

  if (icon === "partly-cloudy") {
    replacement.setAttribute("role", "img");
    replacement.setAttribute("aria-label", condition);

    const sunIcon = document.createElement("i");
    sunIcon.className = "fa-solid fa-sun partly-cloudy-sun";
    sunIcon.setAttribute("aria-hidden", "true");

    const cloudIcon = document.createElement("i");
    cloudIcon.className = "fa-solid fa-cloud partly-cloudy-cloud";
    cloudIcon.setAttribute("aria-hidden", "true");

    replacement.append(sunIcon, cloudIcon);
  } else {
    replacement.setAttribute("aria-hidden", "true");
  }

  iconElement.replaceWith(replacement);
}

function getForecastRowTarget(row, field) {
  const element = row.querySelector(
    `[data-forecast-field="${field}"]`
  );

  if (!element) {
    throw new Error(
      `Cannot render daily forecast: required "${field}" target was not found.`
    );
  }

  return element;
}

function renderCurrentWeatherIcon(iconContainer, icon, description) {
  Array.from(iconContainer.children).forEach(child => {
    const tagName = child.tagName.toLowerCase();

    if (tagName === "i" || tagName === "svg") {
      child.remove();
    }
  });

  iconContainer.removeAttribute("aria-hidden");
  iconContainer.setAttribute("role", "img");
  iconContainer.setAttribute("aria-label", description);

  if (icon === "partly-cloudy") {
    const sunIcon = document.createElement("i");
    sunIcon.className = "fa-solid fa-sun partly-cloudy-sun";
    sunIcon.setAttribute("aria-hidden", "true");

    const cloudIcon = document.createElement("i");
    cloudIcon.className = "fa-solid fa-cloud partly-cloudy-cloud";
    cloudIcon.setAttribute("aria-hidden", "true");

    iconContainer.append(sunIcon, cloudIcon);
    return;
  }

  const weatherIcon = document.createElement("i");
  weatherIcon.className = `fa-solid ${icon} current-weather-icon`;
  weatherIcon.setAttribute("aria-hidden", "true");
  iconContainer.append(weatherIcon);
}

export function renderDailyForecast(weather) {
  const rows = document.querySelectorAll("#forecast .forecast-day");

  if (rows.length === 0) {
    throw new Error(
      "Cannot render daily forecast: no forecast rows were found."
    );
  }

  const daily = weather?.daily;
  const dates = Array.isArray(daily?.time) ? daily.time : [];
  const weatherCodes = Array.isArray(daily?.weather_code)
    ? daily.weather_code
    : [];
  const highs = Array.isArray(daily?.temperature_2m_max)
    ? daily.temperature_2m_max
    : [];
  const lows = Array.isArray(daily?.temperature_2m_min)
    ? daily.temperature_2m_min
    : [];

  const forecasts = Array.from(rows, (_, index) => ({
    index,
    date: parseForecastDate(dates[index])
  })).sort((first, second) => {
    if (!first.date) {
      return second.date ? 1 : first.index - second.index;
    }

    if (!second.date) {
      return -1;
    }

    return first.date.timestamp - second.date.timestamp ||
      first.index - second.index;
  });

  forecasts.forEach(({ index, date }, rowIndex) => {
    const row = rows[rowIndex];
    const dayElement = getForecastRowTarget(row, "day");
    const dateElement = getForecastRowTarget(row, "date");
    const iconElement = getForecastRowTarget(row, "icon");
    const conditionElement = getForecastRowTarget(row, "condition");
    const highElement = getForecastRowTarget(row, "high");
    const lowElement = getForecastRowTarget(row, "low");
    const weatherCode = weatherCodes[index];
    const hasWeatherCode =
      date && Number.isInteger(weatherCode) && weatherCode >= 0;
    const condition = hasWeatherCode
      ? getWeatherConditionDescription(weatherCode)
      : "Forecast unavailable";
    const icon = hasWeatherCode ? getWeatherIcon(weatherCode) : "fa-cloud";
    const high = date ? highs[index] : undefined;
    const low = date ? lows[index] : undefined;

    dayElement.textContent = date
      ? formatForecastWeekday(date.date)
      : "N/A";
    dateElement.textContent = date
      ? formatForecastCalendarDate(date.date)
      : "N/A";

    if (date) {
      dateElement.setAttribute("datetime", date.dateText);
    } else {
      dateElement.removeAttribute("datetime");
    }

    conditionElement.textContent = condition;
    highElement.textContent = Number.isFinite(high)
      ? `${formatNumber(high)}°C`
      : "N/A";
    lowElement.textContent = Number.isFinite(low)
      ? `${formatNumber(low)}°C`
      : "N/A";
    createForecastIcon(iconElement, icon, condition);
  });
}

export function renderCurrentWeather(weather) {
  if (!weather) {
    return;
  }

  const temperatureElement =
    requireElement("temperature", "render current weather");
  const conditionElement =
    requireElement("weather-condition", "render current weather");
  const humidityElement =
    requireElement("humidity", "render current weather");
  const windSpeedElement =
    requireElement("wind-speed", "render current weather");
  const feelsLikeElement =
    requireElement("feels-like", "render current weather");
  const pressureElement =
    requireElement("pressure", "render current weather");
  const iconContainer =
    requireElement("weather-icon", "render current weather");
  const temperatureValueNode = temperatureElement.firstChild;
  const temperatureUnitElement = temperatureElement.querySelector("span");

  if (
    !temperatureValueNode ||
    temperatureValueNode.nodeType !== Node.TEXT_NODE ||
    !temperatureUnitElement
  ) {
    throw new Error(
      'Cannot render current weather: "#temperature" must contain a text value and its existing unit span.'
    );
  }

  const hasTemperature = Number.isFinite(weather.temperature_2m);
  const hasHumidity =
    Number.isFinite(weather.relative_humidity_2m) &&
    weather.relative_humidity_2m >= 0 &&
    weather.relative_humidity_2m <= 100;
  const hasWindSpeed =
    Number.isFinite(weather.wind_speed_10m) &&
    weather.wind_speed_10m >= 0;
  const hasSurfacePressure =
    Number.isFinite(weather.surface_pressure) &&
    weather.surface_pressure >= 0;
  temperatureValueNode.textContent = hasTemperature
    ? `${weather.temperature_2m}`
    : "N/A";
  temperatureUnitElement.textContent = hasTemperature ? "°C" : "";
  const condition =
    getWeatherConditionDescription(weather.weather_code);
  const icon = getWeatherIcon(weather.weather_code);

  conditionElement.textContent = condition;
  renderCurrentWeatherIcon(iconContainer, icon, condition);
  feelsLikeElement.textContent = Number.isFinite(weather.apparent_temperature)
    ? `Feels like ${weather.apparent_temperature}°C`
    : "Feels like N/A";
  humidityElement.textContent = hasHumidity
    ? `${weather.relative_humidity_2m}%`
    : "N/A";
  windSpeedElement.textContent = hasWindSpeed
    ? `${weather.wind_speed_10m} km/h`
    : "N/A";
  pressureElement.textContent = hasSurfacePressure
    ? `${weather.surface_pressure} hPa`
    : "N/A";
}

export function renderLocation(location) {
  const cityNameElement =
    requireElement("city-name", "render location");
  const countryElement =
    requireTarget('[data-weather-field="country"]', "render location");
  const mapLocationElement =
    requireTarget('[data-weather-field="map-location"]', "render location");

  if (!location || typeof location.name !== "string") {
    throw new TypeError(
      "Cannot render location: expected a location object with a string name."
    );
  }

  const country =
    typeof location.country === "string" && location.country.trim()
      ? location.country.trim()
      : "";

  cityNameElement.textContent = location.name;
  countryElement.textContent = country || "N/A";
  mapLocationElement.textContent = country
    ? `${location.name}, ${country}`
    : location.name;
}

export function announceWeatherUpdate(location) {
  const statusElement =
    requireElement("weather-update-status", "announce a weather update");
  const name =
    typeof location?.name === "string" ? location.name.trim() : "";

  if (!name) {
    throw new TypeError(
      "Cannot announce a weather update: location must have a name."
    );
  }

  const country =
    typeof location.country === "string" ? location.country.trim() : "";
  statusElement.textContent =
    `Weather loaded for ${name}${country ? `, ${country}` : ""}.`;
}

export function renderWeatherDetails(weather) {
  const dateElement =
    requireTarget('[data-weather-field="date"]', "render weather details");
  const localTimeElement =
    requireTarget(
      '[data-weather-field="local-time"]',
      "render weather details"
    );
  const visibilityElement =
    requireTarget(
      '[data-weather-field="visibility"]',
      "render weather details"
    );
  const currentTime = weather?.current?.time;
  const parsedCurrentTime = parseLocalDateTime(currentTime);

  dateElement.textContent = formatLocalDate(parsedCurrentTime);
  if (parsedCurrentTime) {
    dateElement.setAttribute("datetime", parsedCurrentTime.dateText);
  } else {
    dateElement.removeAttribute("datetime");
  }
  renderLocalTime(localTimeElement, currentTime);
  visibilityElement.textContent = formatVisibility(weather);
}

export function renderWeatherHighlights(weather) {
  const uvValueElement =
    requireTarget('[data-highlight="uv-index"]', "render weather highlights");
  const uvDescriptionElement =
    requireTarget(
      '[data-highlight-description="uv-index"]',
      "render weather highlights"
    );
  const windValueElement =
    requireTarget('[data-highlight="wind"]', "render weather highlights");
  const windDescriptionElement =
    requireTarget(
      '[data-highlight-description="wind"]',
      "render weather highlights"
    );
  const humidityValueElement =
    requireTarget('[data-highlight="humidity"]', "render weather highlights");
  const humidityDescriptionElement =
    requireTarget(
      '[data-highlight-description="humidity"]',
      "render weather highlights"
    );
  const pressureDescriptionElement =
    requireTarget(
      '[data-highlight-description="pressure"]',
      "render weather highlights"
    );
  const sunriseElement =
    requireTarget('[data-highlight="sunrise"]', "render weather highlights");
  const sunsetElement =
    requireTarget('[data-highlight="sunset"]', "render weather highlights");
  const daylightDescriptionElement =
    requireTarget(
      '[data-highlight-description="daylight"]',
      "render weather highlights"
    );
  const visibilityValueElement =
    requireTarget('[data-highlight="visibility"]', "render weather highlights");
  const visibilityDescriptionElement =
    requireTarget(
      '[data-highlight-description="visibility"]',
      "render weather highlights"
    );
  const current = weather?.current;
  const daily = weather?.daily;
  const uvIndex = daily?.uv_index_max?.[0];
  const windSpeed = current?.wind_speed_10m;
  const humidity = current?.relative_humidity_2m;
  const surfacePressure = current?.surface_pressure;
  const sunrise = daily?.sunrise?.[0];
  const sunset = daily?.sunset?.[0];
  const visibility = formatVisibility(weather);
  const validUvIndex = Number.isFinite(uvIndex) && uvIndex >= 0;
  const validWindSpeed = Number.isFinite(windSpeed) && windSpeed >= 0;
  const validHumidity =
    Number.isFinite(humidity) && humidity >= 0 && humidity <= 100;
  const validPressure =
    Number.isFinite(surfacePressure) && surfacePressure >= 0;
  let uvCategory = "UV data unavailable";

  if (validUvIndex) {
    if (uvIndex <= 2) {
      uvCategory = "Low UV exposure";
    } else if (uvIndex <= 5) {
      uvCategory = "Moderate UV exposure";
    } else if (uvIndex <= 7) {
      uvCategory = "High UV exposure";
    } else if (uvIndex < 11) {
      uvCategory = "Very High UV exposure";
    } else {
      uvCategory = "Extreme UV exposure";
    }
  }

  uvValueElement.textContent = validUvIndex ? formatNumber(uvIndex) : "N/A";
  uvDescriptionElement.textContent = uvCategory;
  windValueElement.textContent = validWindSpeed
    ? `${formatNumber(windSpeed)} km/h`
    : "N/A";
  windDescriptionElement.textContent = validWindSpeed
    ? "Current wind speed"
    : "Wind data unavailable";
  humidityValueElement.textContent = validHumidity
    ? `${formatNumber(humidity, 0)}%`
    : "N/A";
  humidityDescriptionElement.textContent = validHumidity
    ? "Current relative humidity"
    : "Humidity data unavailable";
  pressureDescriptionElement.textContent = validPressure
    ? "Current surface pressure"
    : "Pressure data unavailable";
  renderLocalTime(sunriseElement, sunrise);
  renderLocalTime(sunsetElement, sunset);
  daylightDescriptionElement.textContent = formatDaylight(sunrise, sunset);
  visibilityValueElement.textContent = visibility;
  visibilityDescriptionElement.textContent =
    visibility === "N/A" ? "Visibility data unavailable" : "Hourly reading";
}

export function renderLocationSuggestions(locations) {
  const resultsElement =
    requireTarget("#location-results", "render location suggestions");

  clearLocationSuggestions();

  if (!Array.isArray(locations) || locations.length === 0) {
    return;
  }

  const statusElement = document.createElement("p");
  statusElement.className = "location-results-status";
  statusElement.textContent =
    `${locations.length} matching ${locations.length === 1 ? "location" : "locations"} found`;
  resultsElement.append(statusElement);

  locations.forEach((location, index) => {
    const name =
      typeof location?.name === "string" && location.name.trim()
        ? location.name.trim()
        : "Unknown location";
    const country =
      typeof location?.country === "string" ? location.country.trim() : "";
    const administrativeAreas = ["admin2", "admin1"]
      .map(field =>
        typeof location?.[field] === "string"
          ? location[field].trim()
          : ""
      )
      .filter(Boolean);
    const locationDetails = [...administrativeAreas, country]
      .filter(Boolean)
      .join(", ");
    const suggestionElement = document.createElement("button");
    const nameElement = document.createElement("span");

    suggestionElement.type = "button";
    suggestionElement.className = "location-suggestion";
    suggestionElement.dataset.locationIndex = String(index);
    suggestionElement.setAttribute(
      "aria-label",
      locationDetails ? `${name}, ${locationDetails}` : name
    );
    nameElement.className = "location-suggestion-name";
    nameElement.textContent = name;
    suggestionElement.append(nameElement);

    if (locationDetails) {
      const detailsElement = document.createElement("span");
      detailsElement.className = "location-suggestion-country";
      detailsElement.textContent = locationDetails;
      suggestionElement.append(detailsElement);
    }

    resultsElement.append(suggestionElement);
  });

  resultsElement.hidden = false;
}

export function clearLocationSuggestions() {
  const resultsElement =
    requireTarget("#location-results", "clear location suggestions");

  resultsElement.replaceChildren();
  resultsElement.hidden = true;
}

export function showLoading(message) {
  const loadingElement =
    requireTarget("#loading-indicator", "show loading feedback");
  const updateStatusElement =
    requireElement("weather-update-status", "clear the weather update announcement");

  loadingElement.textContent = message;
  loadingElement.hidden = false;
  updateStatusElement.textContent = "";
}

export function hideLoading() {
  const loadingElement =
    requireTarget("#loading-indicator", "hide loading feedback");

  loadingElement.textContent = "";
  loadingElement.hidden = true;
}

export function showError(message) {
  const errorElement =
    requireTarget("#error-message", "show error feedback");

  errorElement.textContent = message;
  errorElement.hidden = false;
}

export function clearError() {
  const errorElement =
    requireTarget("#error-message", "clear error feedback");

  errorElement.textContent = "";
  errorElement.hidden = true;
}

export function updateSearchInput(value) {
  const searchInput =
    requireElement("city-search", "update the search input");

  searchInput.value = value;
}
