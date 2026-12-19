
const GEOCODING_BASE_URL =
  "https://geocoding-api.open-meteo.com/v1/search";

export async function searchLocations(city) {
  const cleanCity = city.trim();

  if (!cleanCity) {
    throw new Error("Please enter a city name.");
  }

  const params = new URLSearchParams({
    name: cleanCity,
    count: "5",
    language: "en"
  });

  const url = `${GEOCODING_BASE_URL}?${params}`;

  let response;

  try {
    response = await fetch(url);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Location search failed: ${reason}`);
  }

  if (!response.ok) {
    throw new Error(
      `Location search failed. HTTP ${response.status}`
    );
  }

  const data = await response.json();

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Location search returned an invalid response.");
  }

  if (data.results == null) {
    return [];
  }

  if (!Array.isArray(data.results)) {
    throw new Error("Location search returned invalid results.");
  }

  return data.results;
}
