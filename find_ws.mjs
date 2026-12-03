import fs from 'fs';

const js = fs.readFileSync('d:/miniproject/orig_bundle.js', 'utf8');

let pos = 0;
while (true) {
  const found = js.indexOf('/ws/live', pos);
  if (found === -1) break;
  console.log('Found /ws/live at:', found);
  console.log(js.slice(found - 200, found + 200));
  console.log('---');
  pos = found + 1;
}
