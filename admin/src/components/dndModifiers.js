/** Same as @dnd-kit/modifiers' restrictToVerticalAxis, inlined to avoid an extra dependency. */
export const restrictToVerticalAxis = ({ transform }) => ({ ...transform, x: 0 });
