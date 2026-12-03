import fs from 'fs';
import * as prettier from 'prettier';

async function main() {
  const js = fs.readFileSync('d:/miniproject/orig_bundle.js', 'utf8');
  const appCode = js.slice(219700);

  try {
    const formatted = await prettier.format(appCode, { parser: 'babel' });
    fs.writeFileSync('d:/miniproject/decompiled_app.js', formatted, 'utf8');
    console.log('Successfully formatted decompiled_app.js, length:', formatted.length);
  } catch (err) {
    console.error('Prettier parse error:', err.message);
    // save raw if prettier fails
    fs.writeFileSync('d:/miniproject/decompiled_app.js', appCode, 'utf8');
    console.log('Saved raw app code, length:', appCode.length);
  }
}
main().catch(console.error);
