// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ReactionButton } from '../../client/components/Reactions';
import { REACTIONS } from '../../shared/reactions';

afterEach(cleanup);

describe('Réactions rapides', () => {
    it('ouvrir le menu et choisir une réaction ne clique pas sur la ligne du joueur (qui ouvre son deck)', () => {
        const row = vi.fn(), react = vi.fn();
        render(<div onClick={row}><ReactionButton onReact={react} /></div>);
        fireEvent.click(screen.getByLabelText('Réagir'));
        fireEvent.click(screen.getByRole('menu'));
        fireEvent.click(screen.getAllByRole('menuitem')[0]);
        expect(react).toHaveBeenCalledWith(REACTIONS[0].id);
        expect(screen.queryByRole('menu')).toBeNull();
        expect(row).not.toHaveBeenCalled();
    });
});
