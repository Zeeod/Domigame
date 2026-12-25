/**
 * Whose device this is. The server recognises it (a cookie this code cannot read): see server/Members.ts.
 */
import { useCallback, useEffect, useState } from 'react';
import type { Blason } from '../../shared/blason';
import { safeStorage } from '../utils/safeStorage';
import { keepLink, Link, takeLink } from '../utils/links';

export interface Member { id: string; name: string; owner: boolean }
export interface MemberInfo extends Member { invitedBy: string | null; createdAt: number; lastSeen: number; devices: number; blason?: Blason; feats: number }
/** Window event: the owner of the game changed our name or our coat of arms */
export const MEMBER_CHANGED = 'dominion-member-changed';
/** What the link followed is worth */
export interface LinkLook { invitedBy: string | null; device: string | null; known: boolean }

export async function api<T = any>(path: string, body?: unknown): Promise<T> {
    const r = await fetch(`/api${path}`, body === undefined
        ? { credentials: 'same-origin' }
        : { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(data.error || 'Le serveur ne répond pas.'), { status: r.status });
    return data as T;
}

/** What browsers remembered before there were members: lets those who already played come in, once */
const legacy = () => safeStorage.get('dominion_player_token') || undefined;

export type MemberState = 'loading' | 'offline' | 'guest' | 'member';

export function useMember() {
    const [state, setState] = useState<MemberState>('loading');
    const [member, setMember] = useState<Member | null>(null);
    const [link, setLinkState] = useState<Link>(takeLink);
    const [look, setLook] = useState<LinkLook | null>(null);

    const setLink = useCallback((l: Link) => { keepLink(l); setLinkState(l); }, []);

    const refresh = useCallback(async () => {
        try {
            const { member: m } = await api<{ member: Member | null }>('/me');
            setMember(m);
            setState(m ? 'member' : 'guest');
        } catch {
            setState(s => (s === 'loading' ? 'offline' : s));
        }
    }, []);

    useEffect(() => { refresh(); }, [refresh]);
    useEffect(() => {
        window.addEventListener(MEMBER_CHANGED, refresh);
        return () => window.removeEventListener(MEMBER_CHANGED, refresh);
    }, [refresh]);
    useEffect(() => {
        if (state !== 'offline') return;
        const t = setInterval(refresh, 3000);
        return () => clearInterval(t);
    }, [state, refresh]);

    // A link opened in this same tab
    useEffect(() => {
        const onHash = () => { const l = takeLink(); if (Object.keys(l).length) setLinkState(l); };
        window.addEventListener('hashchange', onHash);
        return () => window.removeEventListener('hashchange', onHash);
    }, []);

    useEffect(() => {
        if (state !== 'guest' && !(state === 'member' && link.appareil)) { setLook(null); return; }
        let stale = false;
        api<LinkLook>('/look', { invitation: link.invitation, appareil: link.appareil, legacy: legacy() })
            .then(l => { if (!stale) setLook(l); }).catch(() => undefined);
        return () => { stale = true; };
    }, [state, link]);

    // Already a player: an invitation has nothing to add, the owner's key has
    useEffect(() => {
        if (state !== 'member') return;
        if (link.proprietaire) {
            api<{ member: Member }>('/owner', { proprietaire: link.proprietaire }).then(r => setMember(r.member)).catch(() => undefined);
        }
        if (link.proprietaire || link.invitation) setLink(link.salle ? { salle: link.salle } : {});
    }, [state, link, setLink]);

    const enter = useCallback(async (name: string, useDevice: boolean) => {
        const r = await api<{ member: Member }>('/enter', useDevice
            ? { appareil: link.appareil }
            : { name, invitation: link.invitation, proprietaire: link.proprietaire, legacy: legacy() });
        setMember(r.member);
        setState('member');
        setLink(link.salle ? { salle: link.salle } : {});
    }, [link, setLink]);

    const rename = useCallback(async (name: string) => {
        const r = await api<{ member: Member }>('/name', { name });
        setMember(r.member);
    }, []);

    return { state, member, link, setLink, look, enter, rename, refresh };
}
