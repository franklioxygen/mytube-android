import { useState } from 'react';
import type { TextLayoutEvent } from 'react-native';

export type ClampedText = ReturnType<typeof useClampedText>;

/**
 * State of a text that is cut to `maxLines` until expanded. To know whether it
 * is cut, render a hidden copy without a line limit and pass it `onMeasure`.
 */
export function useClampedText(maxLines: number) {
  const [expanded, setExpanded] = useState(false);
  const [clamped, setClamped] = useState(false);
  return {
    expanded,
    /** Whether the text is long enough to need expanding. */
    clamped,
    numberOfLines: expanded ? undefined : maxLines,
    toggle: () => setExpanded(value => !value),
    onMeasure: (e: TextLayoutEvent) => {
      if (!expanded) setClamped(e.nativeEvent.lines.length > maxLines);
    },
  };
}
