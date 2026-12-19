import * as React from "react";
import styled from "../lib/styled";
import { useTheme } from "styled-components";
import { Portal } from "./Portal";

type Props = {
  image: { src: string; alt?: string; title?: string };
};

/**
 * Minimal click-to-zoom image (replaces react-medium-image-zoom, whose v5 API
 * requires a separately imported stylesheet). Click to open a full-window
 * overlay; click, Escape or scroll to close.
 */
export default function ImageZoom({ image }: Props) {
  const [open, setOpen] = React.useState(false);
  const theme: any = useTheme();

  React.useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", close, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", close);
    };
  }, [open]);

  return (
    <>
      <Thumbnail
        src={image.src}
        alt={image.alt}
        title={image.title}
        onClick={() => setOpen(true)}
      />
      {open && (
        <Portal>
          <Overlay
            style={{ backgroundColor: theme?.background }}
            onClick={() => setOpen(false)}
            role="dialog"
            aria-modal="true"
            data-image-zoom-overlay
          >
            <Zoomed src={image.src} alt={image.alt} title={image.title} />
          </Overlay>
        </Portal>
      )}
    </>
  );
}

const Thumbnail = styled.img`
  max-width: 100%;
  cursor: zoom-in;
`;

const Overlay = styled.div`
  position: fixed;
  inset: 0;
  z-index: 10000;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: zoom-out;
`;

const Zoomed = styled.img`
  max-width: 95vw;
  max-height: 95vh;
  object-fit: contain;
`;
