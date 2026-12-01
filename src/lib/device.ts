/** «Chrome · Windows», «Safari · iPhone» — короткое название устройства по User-Agent (null, если не распознано). */
export function deviceName(ua: string): string | null {
  if (!ua) return null;
  const os =
    /iPhone/.test(ua) ? "iPhone" :
    /iPad/.test(ua) ? "iPad" :
    /Android/.test(ua) ? "Android" :
    /Windows/.test(ua) ? "Windows" :
    /Mac OS X|Macintosh/.test(ua) ? "macOS" :
    /CrOS/.test(ua) ? "ChromeOS" :
    /Linux/.test(ua) ? "Linux" : null;
  const browser =
    /YaBrowser/.test(ua) ? "Яндекс Браузер" :
    /Edg\//.test(ua) ? "Edge" :
    /OPR\/|Opera/.test(ua) ? "Opera" :
    /SamsungBrowser/.test(ua) ? "Samsung Internet" :
    /Firefox|FxiOS/.test(ua) ? "Firefox" :
    /Chrome|CriOS/.test(ua) ? "Chrome" :
    /Safari/.test(ua) ? "Safari" : null;
  const parts = [browser, os].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

/** Телефон 992XXXXXXXXX → «+992 XX XXX XX XX». */
export function formatPhone(digits: string) {
  const m = digits.match(/^992(\d{2})(\d{3})(\d{2})(\d{2})$/);
  return m ? `+992 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : `+${digits}`;
}
