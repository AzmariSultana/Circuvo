import { publicEnv } from "../env";
import type { AddressSuggestion } from "@/components/AddressAutocomplete";

const PLACES_AUTOCOMPLETE_URL = "https://places.googleapis.com/v1/places:autocomplete";

export class PlacesConfigError extends Error {}

class PlacesApiError extends Error {}

interface PlacesAutocompleteResponseBody {
  suggestions?: Array<{
    placePrediction?: {
      placeId?: string;
      text?: { text?: string };
    };
  }>;
}

export async function fetchAddressSuggestions(
  input: string,
  sessionToken: string,
): Promise<AddressSuggestion[]> {
  const apiKey = publicEnv.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    throw new PlacesConfigError("NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is not configured.");
  }

  const res = await fetch(PLACES_AUTOCOMPLETE_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
    },
    body: JSON.stringify({
      input,
      sessionToken,
      includedRegionCodes: ["bd"],
    }),
  });

  if (!res.ok) {
    throw new PlacesApiError(`Places Autocomplete request failed with status ${res.status}`);
  }

  let body: PlacesAutocompleteResponseBody;
  try {
    body = await res.json();
  } catch {
    throw new PlacesApiError("Places Autocomplete returned a non-JSON response.");
  }

  const rawSuggestions = body.suggestions ?? [];
  const suggestions: AddressSuggestion[] = [];
  for (const entry of rawSuggestions) {
    const placeId = entry.placePrediction?.placeId;
    const description = entry.placePrediction?.text?.text;
    if (placeId && description) {
      suggestions.push({ placeId, description });
    }
  }
  return suggestions;
}

const PLACES_DETAILS_URL = "https://places.googleapis.com/v1/places/";

export interface PlaceDetails {
  placeId: string;
  formattedAddress: string;
  latitude: number;
  longitude: number;
}

export async function fetchPlaceDetails(placeId: string): Promise<PlaceDetails> {
  const apiKey = publicEnv.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    throw new PlacesConfigError("NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is not configured.");
  }

  const res = await fetch(`${PLACES_DETAILS_URL}${placeId}?fields=location,formattedAddress`, {
    headers: {
      "X-Goog-Api-Key": apiKey,
    },
  });

  if (!res.ok) {
    throw new PlacesApiError(`Places Details request failed with status ${res.status}`);
  }

  const body = await res.json();
  if (!body.formattedAddress || !body.location?.latitude || !body.location?.longitude) {
    throw new PlacesApiError("Places Details returned incomplete location data.");
  }

  return {
    placeId,
    formattedAddress: body.formattedAddress,
    latitude: body.location.latitude,
    longitude: body.location.longitude,
  };
}

const GEOCODING_URL = "https://maps.googleapis.com/maps/api/geocode/json";

export async function fetchReverseGeocode(lat: number, lng: number): Promise<PlaceDetails> {
  const apiKey = publicEnv.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    throw new PlacesConfigError("NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is not configured.");
  }
  const res = await fetch(`${GEOCODING_URL}?latlng=${lat},${lng}&key=${apiKey}`);
  if (!res.ok) throw new PlacesApiError(`Geocoding failed with status ${res.status}`);
  const body = await res.json();
  if (body.status !== "OK" || !body.results || body.results.length === 0) {
    const errorMsg = body.error_message ? ` - ${body.error_message}` : "";
    throw new PlacesApiError(`Could not determine address for your current location. (Status: ${body.status}${errorMsg})`);
  }
  const result = body.results[0];
  return {
    placeId: result.place_id,
    formattedAddress: result.formatted_address,
    latitude: lat,
    longitude: lng,
  };
}

