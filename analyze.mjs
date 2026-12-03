import fs from 'fs';

async function main() {
  const res = await fetch('https://cogniscan-ew.onrender.com/assets/index-UqWeQ2Yg.js');
  const js = await res.text();
  fs.writeFileSync('d:/miniproject/orig_bundle.js', js, 'utf8');
  console.log('Saved JS, length:', js.length);

  const resCss = await fetch('https://cogniscan-ew.onrender.com/assets/index-Bbl75kIK.css');
  const css = await resCss.text();
  fs.writeFileSync('d:/miniproject/orig_bundle.css', css, 'utf8');
  console.log('Saved CSS, length:', css.length);

  // Search for endpoints, ws, fetch
  const wsMatches = js.match(/(?:ws:\/\/|wss:\/\/|\/ws|\/api\/)[^\s"'`]+/g) || [];
  console.log('Endpoints found:', [...new Set(wsMatches)]);

  // Look for WebSocket
  const ws = js.match(/WebSocket\([^)]+\)/g) || [];
  console.log('WebSocket instantiations:', ws);

  // Look for fetch
  const fetches = js.match(/fetch\([^)]+\)/g) || [];
  console.log('Fetch calls:', fetches);

  // Find where app code starts. App code uses React components and JSX.
  // Let's locate the last 150KB where the app code is
  const appStart = js.indexOf('COGNISCAN');
  console.log('COGNISCAN index:', appStart);

  // Save the app portion
  const appPortion = js.slice(Math.max(0, appStart - 10000));
  fs.writeFileSync('d:/miniproject/app_portion.js', appPortion, 'utf8');
  console.log('App portion length:', appPortion.length);
}
main().catch(console.error);
