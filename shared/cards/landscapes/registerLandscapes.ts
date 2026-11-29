import { RisingSunLandscapes } from './RisingSunCards.js';
import { AdventuresLandscapes } from './AdventuresLandscapes.js';
import { LandscapeExamples } from './LandscapeExamples.js';
import { MenagerieLandscapes } from './MenagerieLandscapes.js';

/**
 * Register ALL landscapes (Events, Projects, Ways, Landmarks, Prophecies)
 * across all expansions.
 */
export function registerAllLandscapes(): void {
    // Basic Examples (contains some from various expansions)
    LandscapeExamples.register();

    // Expansion specific registrations
    RisingSunLandscapes.register();
    AdventuresLandscapes.register();
    MenagerieLandscapes.register();

    // The landscapes of the other expansions (Projects, Landmarks, Events…) are cards of the card registry
}
