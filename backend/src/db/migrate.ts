import { runMigrations } from './client.js';

await runMigrations();
console.log('Migrations applied.');
process.exit(0);
