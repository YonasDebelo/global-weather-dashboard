
const WEATHER_BASE_URL =
  "https://api.open-meteo.com/v1/forecast";

export async function getWeatherByCoordinates({
  latitude,
  longitude
}) {
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new Error("Invalid geographic coordinates.");
  }

  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),

    current: [
      "temperature_2m",
      "relative_humidity_2m",
      "apparent_temperature",
      "weather_code",
      "wind_speed_10m",
      "surface_pressure"
    ].join(","),

    hourly: [
      "visibility",
      "uv_index"
    ].join(","),

    daily: [
      "weather_code",
      "temperature_2m_max",
      "temperature_2m_min",
      "uv_index_max",
      "sunrise",
      "sunset"
    ].join(","),

    forecast_days: "7",
    temperature_unit: "celsius",
    wind_speed_unit: "kmh",
    timezone: "auto"
  });

  const url = `${WEATHER_BASE_URL}?${params}`;

  let response;

  try {
    response = await fetch(url);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Weather request failed: ${reason}`);
  }

  if (!response.ok) {
    throw new Error(
      `Weather request failed. HTTP ${response.status}`
    );
  }

  const data = await response.json();

  return data;
}
