

export const weatherState = {
  searchQuery: "",
  locations: [],
  selectedLocation: null,
  weather: null,
  isLoading: false,
  error: null
};


// Start a new search.
export function startLoading() {
  weatherState.isLoading = true;
  weatherState.error = null;
}


// Store matching locations.
export function setLocations(locations) {
  weatherState.locations = locations;
}


// Store the selected location.
export function setSelectedLocation(location) {
  weatherState.selectedLocation = location;
}


// Store weather data.
export function setWeather(weather) {
  weatherState.weather = weather;
}


// Store an error.
export function setError(message) {
  weatherState.error = message;
}


// Finish the request.
export function finishLoading() {
  weatherState.isLoading = false;
}

export function resetWeatherData() {
  weatherState.locations = [];
  weatherState.selectedLocation = null;
  weatherState.weather = null;
  weatherState.error = null;
}
export function setSearchQuery(query) {
  weatherState.searchQuery = query;
}