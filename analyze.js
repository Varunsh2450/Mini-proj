const fs = require('fs');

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

  // Let's find all occurrences of fetch or WebSocket
  const fetches = [];
  const regex = /(fetch\(|WebSocket\(|\/api\/)[^;)]{1,100}/g;
  let m;
  while ((m = regex.exec(js)) !== null) {
    fetches.push(m[0]);
  }
  console.log('Fetch / WS calls:', [...new Set(fetches)]);

  // Look for tabs
  const tabMatches = js.match(/\{[^}]*id:[^}]*label:[^}]*\}/g) || [];
  console.log('Tabs:', tabMatches);
}
main().catch(console.error);
