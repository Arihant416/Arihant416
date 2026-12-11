// Anchor ids for the platform pieces, shared by the hero map (links) and the stories (targets).
export const pieceId = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
