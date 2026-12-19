import {
  renderCurrentWeather,
  renderLocation
} from "./utils/dashboardUI.js";

const mockWeather = {
  temperature_2m: 18.5,
  weather_code: 3,
  apparent_temperature: 19,
  relative_humidity_2m: 64,
  wind_speed_10m: 12,
  surface_pressure: 1012
};

const mockLocation = {
  name: "Addis Ababa"
};

renderLocation(mockLocation);
renderCurrentWeather(mockWeather);