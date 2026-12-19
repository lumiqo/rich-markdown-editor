import * as React from "react";
import { createPortal } from "react-dom";

type Props = { children?: React.ReactNode };

/**
 * Renders children into a container appended to document.body, using the
 * native React portal API (replaces `react-portal`).
 */
export function Portal({ children }: Props) {
  // Created during render so that children (and their refs) are committed in
  // the same pass; attached to the document before any passive effects run.
  const [node] = React.useState<HTMLElement | null>(() =>
    typeof document === "undefined" ? null : document.createElement("div")
  );

  React.useLayoutEffect(() => {
    if (!node) return;
    document.body.appendChild(node);
    return () => {
      node.remove();
    };
  }, [node]);

  return node ? createPortal(children, node) : null;
}
