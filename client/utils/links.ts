/**
 * The links friends send each other. What they hold is after the "#": browsers do not send it to the server,
 * so it is never written in a log, and the preview of a chat does not use the link up.
 *   #salle=…         a room            #invitation=…   become a player (with or without a room)
 *   #appareil=…      link this device  #proprietaire=… the owner's key
 */
export interface Link { salle?: string; invitation?: string; appareil?: string; proprietaire?: string }

const KEYS = ['salle', 'invitation', 'appareil', 'proprietaire'] as const;
const STORE = 'dominion_link';

export function parseLink(hash: string): Link {
    const params = new URLSearchParams(hash.replace(/^#/, ''));
    const link: Link = {};
    for (const k of KEYS) {
        const v = params.get(k);
        if (v && /^[\w-]{4,100}$/.test(v)) link[k] = v;
    }
    return link;
}

export const linkUrl = (link: Link) => `${window.location.origin}/#${new URLSearchParams(link as Record<string, string>).toString()}`;

/** Takes the link out of the address bar (it is a secret, and it would be followed again at each reload) */
export function takeLink(): Link {
    const link = parseLink(window.location.hash);
    if (Object.keys(link).length) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
        keepLink(link);
        return link;
    }
    try { return JSON.parse(sessionStorage.getItem(STORE) || '{}'); } catch { return {}; }
}

/** Until it has been used: the page may be reloaded in between */
export function keepLink(link: Link) {
    try {
        if (Object.keys(link).length) sessionStorage.setItem(STORE, JSON.stringify(link));
        else sessionStorage.removeItem(STORE);
    } catch { /* no storage */ }
}

/** Copies, also without a secure connection (on the local network); false when only the person can do it */
export async function copyText(text: string): Promise<boolean> {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        const area = document.createElement('textarea');
        area.value = text;
        area.style.cssText = 'position:fixed;opacity:0';
        document.body.appendChild(area);
        area.select();
        let ok = false;
        try { ok = document.execCommand('copy'); } catch { /* refused */ }
        area.remove();
        return ok;
    }
}
