"use client";

import { useState, type MouseEvent } from "react";

type CursorState = {
  x: number;
  y: number;
};

type OffsetState = {
  x: number;
  y: number;
};

export default function CTA() {
  const [cursor, setCursor] = useState<CursorState>({ x: 0, y: 0 });
  const [offset, setOffset] = useState<OffsetState>({ x: 0, y: 0 });
  const [isHovering, setIsHovering] = useState(false);

  function handleMouseMove(event: MouseEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const relativeX = event.clientX - rect.left;
    const relativeY = event.clientY - rect.top;
    const normalizedX = (relativeX / rect.width - 0.5) * 2;
    const normalizedY = (relativeY / rect.height - 0.5) * 2;

    setCursor({ x: relativeX, y: relativeY });
    setOffset({
      x: normalizedX * 10,
      y: normalizedY * 8,
    });
  }

  function handleMouseEnter() {
    setIsHovering(true);
  }

  function handleMouseLeave() {
    setIsHovering(false);
    setOffset({ x: 0, y: 0 });
  }

  return (
    <section className="text-center py-28 px-6">
      <h2 className="text-4xl font-bold">
        Pare de perder dinheiro
        em anúncios
      </h2>

      <div className="mt-10 flex justify-center">
        <button
          className="cta-magnetic bg-primary px-10 py-4 rounded-xl text-lg font-semibold hover:bg-glow"
          onMouseMove={handleMouseMove}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          style={{
            transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
          }}
        >
          <span
            className="cta-cursor-glow"
            style={{
              left: `${cursor.x}px`,
              top: `${cursor.y}px`,
              opacity: isHovering ? 1 : 0,
            }}
          />

          <span className="cta-label">Começar agora</span>
        </button>
      </div>
    </section>
  );
}
