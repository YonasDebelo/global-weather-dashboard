
import { searchLocations } from "../api/geocodingApi.js";

import {
  getWeatherByCoordinates
} from "../api/weatherApi.js";


/**
 * Find possible locations matching a city name.
 */
export async function findLocations(city) {
  const locations = await searchLocations(city);

  if (locations.length === 0) {
    throw new Error(
      `No matching locations found for "${city}".`
    );
  }

  const validLocations = locations.filter(location =>
    location &&
    typeof location === "object" &&
    !Array.isArray(location) &&
    typeof location.name === "string" &&
    location.name.trim() &&
    Number.isFinite(location.latitude) &&
    location.latitude >= -90 &&
    location.latitude <= 90 &&
    Number.isFinite(location.longitude) &&
    location.longitude >= -180 &&
    location.longitude <= 180
  );

  if (validLocations.length === 0) {
    throw new Error("Location search returned no valid locations.");
  }

  if (validLocations.length !== locations.length) {
    console.warn("Location search returned invalid entries; ignoring them.");
  }

  return validLocations;
}


/**
 * Retrieve weather for a selected location.
 */
export async function getWeatherForLocation(location) {
  if (
    !location ||
    typeof location.name !== "string" ||
    !location.name.trim() ||
    !Number.isFinite(location.latitude) ||
    !Number.isFinite(location.longitude) ||
    location.latitude < -90 ||
    location.latitude > 90 ||
    location.longitude < -180 ||
    location.longitude > 180
  ) {
    throw new Error("Please select a valid location.");
  }

  const weather = await getWeatherByCoordinates({
    latitude: location.latitude,
    longitude: location.longitude
  });

  if (
    !weather ||
    typeof weather !== "object" ||
    Array.isArray(weather) ||
    !weather.current ||
    typeof weather.current !== "object" ||
    Array.isArray(weather.current)
  ) {
    throw new Error("Weather response is missing current conditions.");
  }

  if (
    (weather.latitude != null &&
      (!Number.isFinite(weather.latitude) ||
        weather.latitude < -90 ||
        weather.latitude > 90)) ||
    (weather.longitude != null &&
      (!Number.isFinite(weather.longitude) ||
        weather.longitude < -180 ||
        weather.longitude > 180))
  ) {
    throw new Error("Weather response contains invalid coordinates.");
  }

  return {
    location: {
      name: location.name,
      country: location.country,
      latitude: location.latitude,
      longitude: location.longitude,
      timezone: location.timezone
    },

    weather
  };
}
