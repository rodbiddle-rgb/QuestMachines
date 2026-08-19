/** Developer Mode is URL-only. It must never be stored on the device. */
export function developerModeFromSearch(search: string): boolean {
  return new URLSearchParams(search).get('dev') === '1';
}

/** Keep ?dev=1 on in-app navigation so a refresh of a normal URL stays normal. */
export function withDevSearch(pathname: string, search: string): string {
  if (!developerModeFromSearch(search)) {
    return pathname;
  }
  return `${pathname}?dev=1`;
}

