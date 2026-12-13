/**
 * Écrit tools/art/cards.json (id, nom, extension, format, description visuelle) pour le générateur d'images,
 * et signale les cartes sans description dans tools/art/prompts/*.json.
 * Usage : npx tsx tools/art/export-cards.ts
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { CardRegistry } from '../../shared/cards/index';
import { getCardExpansion } from '../../shared/cards/expansions';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASICS = new Set(['copper', 'silver', 'gold', 'platinum', 'estate', 'duchy', 'province', 'colony', 'curse', 'potion']);
const LANDSCAPES = ['event', 'landmark', 'project', 'way', 'ally', 'trait', 'prophecy', 'boon', 'hex', 'state', 'artifact'];

const prompts: Record<string, string> = {};
for (const f of fs.readdirSync(path.join(HERE, 'prompts')).filter(f => f.endsWith('.json'))) {
    Object.assign(prompts, JSON.parse(fs.readFileSync(path.join(HERE, 'prompts', f), 'utf8')));
}

const cards = Object.values(CardRegistry.getAll())
    .filter(c => c.id && !c.id.startsWith('pile') && c.id !== 'back')
    .map(c => {
        const types = c.types.map(t => String(t).toLowerCase());
        return {
            id: c.id,
            name: c.name,
            expansion: getCardExpansion(c) ?? 'autre',
            format: BASICS.has(c.id) ? 'square' : types.some(t => LANDSCAPES.includes(t)) ? 'landscape' : 'standard',
            types,
            prompt: prompts[c.id] ?? '',
        };
    })
    .sort((a, b) => a.id.localeCompare(b.id));

const missing = cards.filter(c => !c.prompt);
fs.writeFileSync(path.join(HERE, 'cards.json'), JSON.stringify(cards, null, 1));
console.log(`${cards.length} cartes exportées dans tools/art/cards.json`);
if (missing.length) {
    console.log(`${missing.length} sans description (le nom anglais sera utilisé) : ${missing.map(c => c.id).join(', ')}`);
}
