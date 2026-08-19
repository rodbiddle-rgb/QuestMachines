/** Developer Mode is URL-only. It must never be stored on the device. */
export function developerModeFromSearch(search: string): boolean {
  return new URLSearchParams(search).get('dev') === '1';
}
