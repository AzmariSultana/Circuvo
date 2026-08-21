import { distanceKm } from "./src/lib/geoDistance";

const pickup = { lat: 23.8191441, lng: 90.45259539999999 };
const collector = { lat: 23.8191441, lng: 90.4525954 }; // Assuming same

console.log("Distance:", distanceKm(pickup, collector));
