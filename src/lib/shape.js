// Which of the two layouts a screen gets. Tall: the figure on top, the blocks in the middle and the
// words at the bottom (phones, tablets held upright, half-width windows, small unfolded phones).
// Otherwise the words stand on the left and the blocks beside them.
export const isTall = (w, h) => w / h < 0.95 || (w < 820 && w / h < 1.15);
