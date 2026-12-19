import {
  handleCitySearch,
  handleLocationSelection
} from "./main.js";

async function testDashboard() {
  try {
    const locations = await handleCitySearch("Addis Ababa");

    if (locations.length === 0) {
      throw new Error("No locations were found.");
    }

    const selectedLocation = locations[0];

    const result = await handleLocationSelection(selectedLocation);

    if (!result) {
      throw new Error("Could not load weather data.");
    }

    console.log("Dashboard integration test successful!");
    console.log("Selected location:", result.location);
    console.log("Weather data:", result.weather);

  } catch (error) {
    console.error("Dashboard integration test failed:", error);
  }
}

testDashboard();