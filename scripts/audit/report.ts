/**
 * Reads the bug reports sent from the game ("Signaler un bug").
 *
 *   npx tsx scripts/audit/report.ts [folder]            the list
 *   npx tsx scripts/audit/report.ts <file.json>         the details, and the last actions played again
 *
 * Folder: data/bug-reports by default (on the NAS: //NAS/docker/dominion/data/bug-reports).
 */
import fs from 'fs';
import path from 'path';
import '../../shared/cards/index.js';
import { CardRegistry } from '../../shared/cards/index.js';
import { ActionResolver } from '../../shared/engine/ActionResolver.js';
import { RulesValidator } from '../../shared/engine/RulesValidator.js';
import { bugReportDir } from '../../server/BugReports.js';

const log = console.log;
console.log = console.warn = console.info = console.error = () => undefined;

/** Plays one recorded action again on the state it was sent to: what does today's code answer? */
export function replayAction(entry: any): { ok: boolean; error?: string; state?: any } {
    if (!entry.before) return { ok: false, error: 'état non gardé' };
    try {
        const v = RulesValidator.validate(entry.before, entry.playerId, entry.action);
        if (!v.valid) return { ok: false, error: v.error };
        const r: any = ActionResolver.resolve(entry.before, entry.playerId, entry.action);
        return { ok: r.success, error: r.error, state: r.state };
    } catch (e: any) {
        return { ok: false, error: String(e?.stack || e) };
    }
}

const isMain = process.argv[1] && /report\.ts$/.test(process.argv[1]);
if (isMain) {
    const target = process.argv[2] || bugReportDir();
    if (!target.endsWith('.json')) {
        const files = fs.existsSync(target) ? fs.readdirSync(target).filter(f => f.endsWith('.json')).sort() : [];
        if (!files.length) log('Aucun signalement dans ' + target);
        for (const f of files) {
            const r = JSON.parse(fs.readFileSync(path.join(target, f), 'utf8'));
            log(`${f}\n    ${r.reporter}${r.state ? `, tour ${r.state.turnNumber}` : ', salon'} : ${r.comment || '(sans commentaire)'}`);
        }
        process.exit(0);
    }

    const r = JSON.parse(fs.readFileSync(target, 'utf8'));
    const cards = (l: any[]) => (l || []).map(c => CardRegistry.get(c.id)?.name ?? c.id).join(', ') || '—';
    log(`${r.date}  salle ${r.room}  par ${r.reporter}${r.spectator ? ' (spectateur)' : ''}\n« ${r.comment} »\n`);
    if (r.client?.screen) log(`Écran ${r.client.screen}  ${r.client.browser}`);
    for (const e of r.client?.errors || []) log(`  erreur ${e.at} ${e.text}`);
    if (r.client?.windows?.length) log('Fenêtres : ' + r.client.windows.join(' | '));

    const s = r.state;
    if (s) {
        log(`\nTour ${s.turnNumber}, phase ${s.phase}, à ${s.players[s.currentPlayerIndex]?.name}. Royaume : ${(s.kingdomCards || []).join(', ')}. Paysages : ${(s.landscapes || []).join(', ') || '—'}`);
        for (const p of s.players) log(`  ${p.name} — main : ${cards(p.hand)} / en jeu : ${cards(p.playArea)} / pioche ${p.deck.length}, défausse ${p.discardPile.length}`);
        const d = s.pendingDecision;
        log(d ? `Choix en cours (${d.playerId}) ${d.type}/${d.context?.specialAction ?? '-'} : « ${d.message} » ${JSON.stringify(d.constraints)}` : 'Aucun choix en cours.');
        if (r.client?.decision?.id !== d?.id) log(`⚠ Le joueur voyait un autre choix : ${JSON.stringify(r.client?.decision ?? null)}`);
    }

    log('\nDernières actions (puis la réponse du code actuel) :');
    for (const a of r.actions || []) {
        const again = a.before ? replayAction(a) : null;
        log(`  ${new Date(a.at).toISOString().slice(11, 19)} ${a.playerId}${a.auto ? ' (auto)' : ''} ${JSON.stringify(a.action).slice(0, 200)} → ${a.ok ? 'ok' : 'REFUS ' + (a.error ?? '')}`
            + (again ? `  | rejoué : ${again.ok ? 'ok' : 'REFUS ' + again.error}` : ''));
    }
    log('\nJournal :');
    for (const l of (r.logs || []).slice(-25)) log('  ' + (l.message ?? JSON.stringify(l)));
    process.exit(0);
}
