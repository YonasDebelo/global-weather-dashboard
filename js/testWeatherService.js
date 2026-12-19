
import {
  findLocations,
  getWeatherForLocation
} from "./services/weatherService.js";


async function testWeatherService() {
  try {
    // Step 1: Search for a city.
    const locations = await findLocations("Addis Ababa");

    console.log("Matching locations:");
    console.log(locations);

    // Step 2: Select the first result for this test.
    const selectedLocation = locations[0];

    // Step 3: Retrieve its weather.
    const result = await getWeatherForLocation(
      selectedLocation
    );

    console.log("Selected location:");
    console.log(result.location);

    console.log("Current weather:");
    console.log(result.weather.current);

    console.log("Daily forecast:");
    console.log(result.weather.daily);

  } catch (error) {
    console.error("Weather service error:", error.message);
  }
}

testWeatherService();
