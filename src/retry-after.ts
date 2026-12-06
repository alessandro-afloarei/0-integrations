const delay = (value: number | undefined) => value === undefined || !(value >= 0) ? null : Math.min(Math.ceil(value), Number.MAX_SAFE_INTEGER);

/** Parses an RFC 9110 HTTP-date (IMF-fixdate or obsolete forms, weekday checked) to epoch ms. */
export function httpDate(value: string, nowMs: number): number | null {
  let canonical = value;
  const rfc850 = /^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), (\d{2})-([A-Z][a-z]{2})-(\d{2}) (\d{2}:\d{2}:\d{2} GMT)$/u.exec(value);
  const asctime = !rfc850 && /^([A-Z][a-z]{2}) ([A-Z][a-z]{2}) ( \d|\d{2}) (\d{2}:\d{2}:\d{2}) (\d{4})$/u.exec(value);
  if (rfc850) {
    const [, weekday = '', day = '', month = '', shortYear = '', time = ''] = rfc850;
    const ceiling = new Date(nowMs);
    ceiling.setUTCFullYear(ceiling.getUTCFullYear() + 50);
    let year = Math.floor(ceiling.getUTCFullYear() / 100) * 100 + Number(shortYear);
    if (Date.parse(`${day} ${month} ${String(year)} ${time}`) > ceiling.getTime()) year -= 100;
    canonical = `${weekday.slice(0, 3)}, ${day} ${month} ${String(year).padStart(4, '0')} ${time}`;
  } else if (asctime) {
    const [, weekday = '', month = '', day = '', time = '', year = ''] = asctime;
    canonical = `${weekday}, ${day.trim().padStart(2, '0')} ${month} ${year} ${time} GMT`;
  }
  if (!/^[A-Z][a-z]{2}, \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT$/u.test(canonical)) return null;
  const timestamp = Date.parse(canonical);
  return new Date(timestamp).toUTCString() === canonical ? timestamp : null;
}

export function retryAfterMs(headers: Headers, nowMs: number, bodyWaitMs?: number): number | null {
  const value = headers.get('retry-after');
  const timestamp = value === null || /^\d+(?:\.\d+)?$/u.test(value) ? null : httpDate(value, nowMs);
  const header = value === null ? null : /^\d+(?:\.\d+)?$/u.test(value) ? delay(Number(value) * 1000) : timestamp === null ? null : delay(Math.max(0, timestamp - nowMs));
  return header || (delay(bodyWaitMs) ?? header);
}
