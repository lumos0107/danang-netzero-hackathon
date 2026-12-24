/** Base-map style for a region. Vietmap covers Southeast Asia only, so the API picks the source per region. */
export function styleUrl(region: string): string {
  return `/api/basemap/style.json?region=${encodeURIComponent(region)}`;
}
