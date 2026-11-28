/*
 * OPTIONAL sample data for trying out the dashboard on a development database.
 *   npm run db:demo            add ~60 days of sample appointments and page views
 *   npm run db:demo -- --clear remove sample appointments (tagged "[demo]") and all page-view history before today
 * Do not run this on the live hospital database.
 */
import { pool, query } from '../src/db.js';

const clear = process.argv.includes('--clear');
if (clear) {
  const a = await query("DELETE FROM appointments WHERE notes = '[demo]'");
  const v = await query('DELETE FROM page_views WHERE view_date < CURDATE()');
  console.log(`Removed ${a.affectedRows} demo appointments and ${v.affectedRows} page-view rows.`);
  await pool.end();
  process.exit(0);
}

const depts = (await query('SELECT name FROM departments WHERE is_active = 1 ORDER BY position')).map((d) => d.name);
const names = ['Demo Patient A', 'Demo Patient B', 'Demo Patient C', 'Demo Patient D', 'Demo Patient E', 'Demo Patient F'];
const paths = [['/', 40], ['/doctors', 14], ['/services', 10], ['/contact', 9], ['/services/angioplasty', 6], ['/blog', 5], ['/about', 5], ['/departments', 4],
  ['/services/open-heart-bypass-surgery', 4], ['/blog/poor-sleep-heart-brain-immune-system', 3]];
const rnd = (n) => Math.floor(Math.random() * n);
const weighted = (arr) => arr[Math.min(arr.length - 1, Math.floor(Math.pow(Math.random(), 1.8) * arr.length))];
const pad = (n) => String(n).padStart(2, '0');

let appts = 0;
for (let day = 59; day >= 0; day--) {
  const d = new Date(); d.setDate(d.getDate() - day);
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const weekend = [0, 6].includes(d.getDay());
  const growth = 1 + (59 - day) / 80;
  const count = Math.round((weekend ? 2 : 4) * growth + rnd(3));
  for (let i = 0; i < count; i++) {
    const age = day;
    const status = age === 0 ? 'new' : age < 3 ? weighted(['new', 'confirmed', 'completed']) : weighted(['completed', 'confirmed', 'cancelled', 'completed']);
    await query(
      `INSERT INTO appointments (patient_name, phone, department, preferred_time, message, source, status, notes, created_at)
       VALUES (?,?,?,?,?,?,?,'[demo]',?)`,
      [names[rnd(names.length)], `+91 90000${pad(rnd(100))}${pad(rnd(100))}${rnd(10)}`, Math.random() < 0.15 ? null : weighted(depts),
        ['Morning', 'Afternoon', 'Evening', null][rnd(4)], 'Sample request created by the demo script', Math.random() < 0.3 ? 'chatbot' : 'website', status,
        `${date} ${pad(8 + rnd(12))}:${pad(rnd(60))}:00`]);
    appts++;
  }
  for (const [p, base] of paths) {
    const views = Math.round(base * growth * (weekend ? 0.7 : 1) * (0.7 + Math.random() * 0.6));
    await query('INSERT INTO page_views (view_date, path, views) VALUES (?,?,?) ON DUPLICATE KEY UPDATE views = views + VALUES(views)', [date, p, views]);
  }
}
console.log(`Added ${appts} demo appointments and 60 days of page views. Remove them with: npm run db:demo -- --clear`);
await pool.end();
