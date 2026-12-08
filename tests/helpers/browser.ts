import { chromium } from 'playwright';

/**
 * Decides once per test process whether a Chromium can actually be launched.
 *
 * Browser-backed tests exercise the real transport, so they cannot run on a
 * fresh clone until `npx playwright install chromium` has been run (or, on
 * Linux, until the system libraries Chromium links against are present).
 * Returning a skip reason instead of letting the launch throw keeps `npm test`
 * green for everything that does not need a browser, and the reason says
 * exactly how to enable the rest.
 *
 * Only the two environmental failures are skipped: a missing browser binary
 * and missing system libraries. Any other launch error is a real defect and
 * still fails the test. Set CARSEARCH_REQUIRE_BROWSER=1 (as CI should) to turn
 * a missing browser into a failure instead of a skip.
 */
const ENVIRONMENTAL = /Executable doesn't exist|Host system is missing dependencies|error while loading shared libraries/i;

async function detect(): Promise<string | false> {
  try {
    const browser = await chromium.launch();
    await browser.close();
    return false;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (process.env.CARSEARCH_REQUIRE_BROWSER === '1' || !ENVIRONMENTAL.test(message)) return false;
    return 'Chromium is not available here. Run `npx playwright install chromium` (on Linux, `npx playwright install --with-deps chromium`) to run the browser tests.';
  }
}

export const browserSkipReason: string | false = await detect();
