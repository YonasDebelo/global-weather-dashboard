import {
  weatherState,
  startLoading,
  setLocations,
  setSelectedLocation,
  setWeather,
  setError,
  finishLoading,
  resetWeatherData
} from "./state/weatherState.js";

console.log("Initial state:", weatherState);

startLoading();

setLocations([
  { name: "Addis Ababa", country: "Ethiopia" }
]);

setSelectedLocation(weatherState.locations[0]);

setWeather({
  current: {
    temperature_2m: 13.3
  }
});

console.log("After successful search:", weatherState);

finishLoading();

resetWeatherData();

console.log("After reset:", weatherState);