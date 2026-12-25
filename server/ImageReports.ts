/**
 * "Signaler cette image": one line per report in data/image-reports.jsonl (the Docker volume), so that the
 * badly drawn card images can be redone. Read them on the PC with: python tools/art/signalements.py
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { CardRegistry } from '../shared/cards/index.js';
import { FILM_PROBLEMS, IMAGE_PROBLEMS } from '../shared/imageProblems.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MAX_BYTES = 2_000_000; // a few thousand reports: beyond, the oldest half is dropped

export const imageReportFile = () =>
    process.env.IMAGE_REPORT_FILE || path.join(__dirname, '..', 'data', 'image-reports.jsonl');

export function writeImageReport(data: any, reporter: string): { success: boolean; error?: string } {
    const cardId = String(data?.cardId ?? '');
    const problem = String(data?.problem ?? '');
    if (!CardRegistry.get(cardId)) return { success: false, error: 'Carte inconnue.' };
    if (!Object.hasOwn(IMAGE_PROBLEMS, problem) && !Object.hasOwn(FILM_PROBLEMS, problem)) return { success: false, error: 'Problème inconnu.' };
    const comment = String(data?.comment ?? '').replace(/\s+/g, ' ').trim().slice(0, 500);
    const file = imageReportFile();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    if (fs.existsSync(file) && fs.statSync(file).size > MAX_BYTES) {
        const lines = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean);
        fs.writeFileSync(file, lines.slice(Math.floor(lines.length / 2)).join('\n') + '\n');
    }
    const line = { date: new Date().toISOString(), cardId, problem, comment, reporter: String(reporter).slice(0, 40) };
    fs.appendFileSync(file, JSON.stringify(line) + '\n');
    return { success: true };
}
