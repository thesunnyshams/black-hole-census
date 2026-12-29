/* The public archives these catalogs come from answer 502 or 503 for minutes at
   a time and then recover, so a single failed request says nothing about
   whether the data is there. Retry with a growing pause, and throw if the
   archive never answers: a rebuild must fail loudly rather than write a
   catalog with a hole in it. */
export async function fetchRetry(url, { attempts = 8, timeoutMs = 180000, label = new URL(url).host } = {}) {
  let last;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
      const body = await response.text();
      if (response.ok) return body;
      last = new Error(`${label} returned ${response.status}`);
      if (response.status < 500 && response.status !== 429) throw Object.assign(last, { fatal: true });
    } catch (error) {
      if (error.fatal) throw error;
      last = error;
    }
    if (attempt < attempts) {
      const pause = Math.min(60, 5 * attempt);
      console.log(`${label}: attempt ${attempt} failed (${last.message}), retrying in ${pause}s`);
      await new Promise(resolve => setTimeout(resolve, pause * 1000));
    }
  }
  throw last;
}
