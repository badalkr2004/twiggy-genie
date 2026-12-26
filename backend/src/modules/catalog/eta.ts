const rad = (deg: number) => (deg * Math.PI) / 180;

/** Prep time plus travel at about 20 km/h (3 minutes per km). */
export function etaMinutes(from: { lat: number; lng: number }, to: { lat: number; lng: number }, prep: number) {
  const km = 6371 * Math.hypot(rad(to.lat - from.lat), rad(to.lng - from.lng) * Math.cos(rad(from.lat)));
  return Math.round(prep + km * 3);
}
