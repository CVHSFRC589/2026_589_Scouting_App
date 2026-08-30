#!/usr/bin/env node
/**
 * Exports the 2026 Falkon Scouting Supabase database to JSON + CSV.
 *
 * Usage:
 *   node export_supabase.mjs                 # uses the publishable (anon) key -> public tables only
 *   SUPABASE_SECRET_KEY=sb_secret_... node export_supabase.mjs   # full export incl. RLS-protected tables
 *
 * Writes to TestData/2026/json/<table>.json and TestData/2026/csv/<table>.csv
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, '2026');

const URL_BASE = process.env.SUPABASE_URL || 'https://zrgralboiwmbunmsrehz.supabase.co';
const KEY = process.env.SUPABASE_SECRET_KEY
  || process.env.SUPABASE_PUBLISHABLE_KEY
  || 'sb_publishable_jAhPv5RtLmwgz_5VNXLdtg_83DTJKB0';

const TABLES = [
  'scouting_reports',   // base table: every match + pit report
  'match_reports',      // view over scouting_reports where report_type='match'
  'pit_reports',        // view over scouting_reports where report_type='pit'
  'teams',              // TBA-sourced team metadata
  'robot_comments',     // per-robot free-text notes
  'in_progress_reports',// partially-filled reports (autosave)
  'push_tokens',        // Expo push notification tokens
  'profiles',           // RLS-protected: needs SUPABASE_SECRET_KEY
  'comments',           // RLS-protected: needs SUPABASE_SECRET_KEY
  'point_wagers',       // RLS-protected: needs SUPABASE_SECRET_KEY
];

const PAGE = 1000;

const headers = { apikey: KEY, Authorization: `Bearer ${KEY}` };

async function fetchAll(table) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const to = from + PAGE - 1;
    const res = await fetch(`${URL_BASE}/rest/v1/${table}?select=*`, {
      headers: { ...headers, Range: `${from}-${to}`, 'Range-Unit': 'items' },
    });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`HTTP ${res.status}: ${body.slice(0, 200)}`);
    }
    const page = await res.json();
    rows.push(...page);
    if (page.length < PAGE) break;
  }
  return rows;
}

function toCsv(rows) {
  if (!rows.length) return '';
  const cols = [...new Set(rows.flatMap(Object.keys))];
  const esc = (v) => {
    if (v === null || v === undefined) return '';
    const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n') + '\n';
}

mkdirSync(join(OUT, 'json'), { recursive: true });
mkdirSync(join(OUT, 'csv'), { recursive: true });

const manifest = { exported_at: new Date().toISOString(), source: URL_BASE, key_type: KEY.startsWith('sb_secret') ? 'secret' : 'publishable', tables: {} };

for (const table of TABLES) {
  try {
    const rows = await fetchAll(table);
    writeFileSync(join(OUT, 'json', `${table}.json`), JSON.stringify(rows, null, 2) + '\n');
    writeFileSync(join(OUT, 'csv', `${table}.csv`), toCsv(rows));
    const cols = rows.length ? [...new Set(rows.flatMap(Object.keys))] : [];
    manifest.tables[table] = { rows: rows.length, columns: cols };
    console.log(`OK   ${table.padEnd(22)} ${String(rows.length).padStart(5)} rows, ${cols.length} cols`);
  } catch (e) {
    manifest.tables[table] = { rows: 0, error: String(e.message) };
    console.log(`FAIL ${table.padEnd(22)} ${e.message}`);
  }
}

writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log('\nWrote manifest.json');
