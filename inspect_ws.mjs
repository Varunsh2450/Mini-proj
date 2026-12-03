import fs from 'fs';

const app = fs.readFileSync('d:/miniproject/app_portion.js', 'utf8');

// Find where WebSocket or /ws/live is used
const idx = app.indexOf('/ws/live');
console.log('Context around /ws/live:', app.slice(Math.max(0, idx - 400), idx + 400));
