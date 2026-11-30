/**
 * "Signaler un bug": one JSON file per report in data/bug-reports (the Docker volume), with everything needed
 * to replay the situation: the whole state, the last actions (and the states before them), the log, the screen.
 * Read them with: npx tsx scripts/audit/report.ts
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MAX_REPORTS = 200;

export const bugReportDir = () => process.env.BUG_REPORT_DIR || path.join(__dirname, '..', 'data', 'bug-reports');

/** Player ids are what identifies a player to the server: they are never written in a report */
export function hidePlayerIds(json: string, ids: string[]): string {
    ids.forEach((id, i) => {
        const alias = `joueur${i + 1}`;
        if (id.length >= 10) json = json.split(id).join(alias);
        else json = json.split(`"${id}"`).join(`"${alias}"`);
    });
    return json;
}

const safe = (s: string) => s.normalize('NFD').replace(/[^a-zA-Z0-9]+/g, '').slice(0, 20) || 'x';

/** Writes the report and returns its file name. The oldest ones are removed beyond MAX_REPORTS. */
export function writeBugReport(report: { room: string; reporter: string } & Record<string, unknown>, playerIds: string[]): string {
    const dir = bugReportDir();
    fs.mkdirSync(dir, { recursive: true });
    const stamp = new Date().toISOString().slice(0, 23).replace('T', '_').replace(/[:.]/g, '-');
    const name = `${stamp}_${safe(report.room)}_${safe(report.reporter)}.json`;
    fs.writeFileSync(path.join(dir, name), hidePlayerIds(JSON.stringify(report), playerIds));
    const all = fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort();
    for (const old of all.slice(0, Math.max(0, all.length - MAX_REPORTS))) fs.unlinkSync(path.join(dir, old));
    return name;
}
