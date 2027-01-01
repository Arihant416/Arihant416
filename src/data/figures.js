// The words on and beside the pictures. No figure here is new: every number stands in experience.js, in
// the story it belongs to (tools/checks/look.mjs).
export const KEYWORDS = ['Backend engineer', 'APIs, platforms, reliability', 'New Delhi, India'];

// Each story's result, first as a figure and then in words.
export const STORIES = {
  'faster-identity-checks': {
    sides: [['before', 'Before', '2.2s'], ['after', 'After', '1.45s']],
    title: 'Faster identity checks',
  },
  'shared-egress-framework': {
    sides: [['before', 'Before', '60–70%'], ['after', 'After', '90–95%']],
    title: 'First attempts that work',
  },
  'migration-in-stages': {
    figure: '240+ APIs',
    title: 'moved to Python 3.12, with no production rollback',
  },
  'shared-utilities': {
    figure: '200+ APIs',
    title: 'on shared Python libraries',
  },
};

// What a screen reader hears of the picture behind the page.
export const SKY = 'Behind the page one night goes by: dusk over Lower Manhattan; then rain on a window, with the city out of focus behind it and two drops that race down the glass; and a sunrise over the sea.';
