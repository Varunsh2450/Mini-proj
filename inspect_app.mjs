import fs from 'fs';

const app = fs.readFileSync('d:/miniproject/app_portion.js', 'utf8');

// Find variable definitions for y and b
const wsIndex = app.indexOf('WebSocket(b)');
console.log('Context around WebSocket:', app.slice(Math.max(0, wsIndex - 300), wsIndex + 200));

// Find all tabs
const tabIndex = app.indexOf('label:');
console.log('--- Search for tab labels ---');
const regex = /\{[^}]*id:([^,}]+)[^}]*label:([^,}]+)[^}]*\}/g;
let match;
while ((match = regex.exec(app)) !== null) {
  console.log(match[0]);
}

// Let's find all component names or function definitions
console.log('--- Functions / Components in app_portion ---');
const funcMatches = app.match(/(?:function\s+([A-Za-z0-9_$]+)|const\s+([A-Za-z0-9_$]+)\s*=\s*(?:\([^)]*\)|[A-Za-z0-9_$]+)\s*=>)/g) || [];
console.log('Top components/functions:', funcMatches.slice(0, 30));
