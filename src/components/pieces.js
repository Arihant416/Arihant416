// Anchor ids for the platform pieces, shared by the map (links) and the stories (targets), and
// for the roles in Experience (Skills links to them).
export const pieceId = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const roleId = (title) => `role-${pieceId(title)}`;
