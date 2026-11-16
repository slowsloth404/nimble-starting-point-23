/** Small wrapper around the browser's geolocation API with friendly error messages. */
export type GeoFix = { lat: number; lng: number; accuracy: number };

export function getCurrentPosition(): Promise<GeoFix> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new Error("Your browser does not support location."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error("Location permission was denied. Allow location for this site in your browser settings and try again."));
        } else if (err.code === err.TIMEOUT) {
          reject(new Error("Getting your location took too long. Move to an open area and try again."));
        } else {
          reject(new Error("We couldn't find your location. Please try again."));
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  });
}
