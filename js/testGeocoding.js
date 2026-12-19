import { searchLocations } from "./api/geocodingApi.js";

async function testGeocoding() {
  try {
    const locations = await searchLocations("Addis Ababa");

    console.log(locations);

  } catch (error) {
    console.error(error.message);
  }
}

testGeocoding();