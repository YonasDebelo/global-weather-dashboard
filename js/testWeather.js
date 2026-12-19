import {
  getWeatherByCoordinates
} from "./api/weatherApi.js";

async function testWeather() {
  try {
    const weather = await getWeatherByCoordinates({
      latitude: 9.03,
      longitude: 38.74
    });

    console.log("Current weather:");
    console.log(weather.current);

    console.log("Daily forecast:");
    console.log(weather.daily);

  } catch (error) {
    console.error(error.message);
  }
}

testWeather();