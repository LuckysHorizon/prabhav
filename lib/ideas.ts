import type { TemplateId } from "./templates.ts";

/** Works for any clips, so nobody has to think of words before they see a Short. */
export const fromClips = "Go by what my clips show";

/** Ready to use as they are, and true of anyone's clips: they name no person, place or price. */
const byTemplate: Record<TemplateId, string[]> = {
  story: ["A small moment that ended in a surprise", "Something I learned the hard way"],
  pitch: ["A film idea about two people and one secret", "A film idea set in one night"],
  three: ["Three things I love about this place", "Three tips I wish I knew earlier"],
  shop: ["My shop, and what makes it special", "How we make it, from start to finish"],
  change: ["How it looked before, and how it looks now", "A recipe, from raw to ready"],
};

/** What to offer under the empty box. A copied or written template has no subject of its own. */
export const ideasFor = (choice: string) => [fromClips, ...byTemplate[choice as TemplateId] ?? ["A day in my life", "How we make it, from start to finish"]];

/** The shortest description the server takes. */
export const enough = (idea: string) => idea.trim().length >= 8;
