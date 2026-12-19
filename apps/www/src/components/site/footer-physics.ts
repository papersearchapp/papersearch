const clamp = (value: number, limit: number) =>
  Math.max(0, Math.min(value, limit));

// Measure the rotated artwork once in viewBox units, including round stroke caps.
function artworkBounds(button: HTMLButtonElement) {
  const angle =
    (Number.parseFloat(button.style.getPropertyValue("--angle")) * Math.PI) /
    180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  let left = Number.POSITIVE_INFINITY;
  let top = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;

  for (const shape of button.querySelectorAll<SVGGeometryElement>("svg > *")) {
    const style = getComputedStyle(shape);
    const radius =
      style.stroke === "none" ? 0 : Number.parseFloat(style.strokeWidth) / 2;
    const length = shape.getTotalLength();
    const steps = Math.ceil(length / 2);
    for (let i = 0; i <= steps; i++) {
      const point = shape.getPointAtLength((length * i) / steps);
      const x = 100 + (point.x - 100) * cos - (point.y - 100) * sin;
      const y = 100 + (point.x - 100) * sin + (point.y - 100) * cos;
      left = Math.min(left, x - radius);
      top = Math.min(top, y - radius);
      right = Math.max(right, x + radius);
      bottom = Math.max(bottom, y + radius);
    }
  }
  return {
    left: left / 200,
    top: top / 200,
    width: (right - left) / 200,
    height: (bottom - top) / 200,
  };
}

export function animateBoard(board: HTMLElement) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let width = board.clientWidth;
  let height = board.clientHeight;
  let layer = 0;
  let visible = false;
  let frame = 0;
  let lastTime = 0;

  interface Piece {
    art: ReturnType<typeof artworkBounds>;
    button: HTMLButtonElement;
    height: number;
    held: boolean;
    size: number;
    vx: number;
    vy: number;
    width: number;
    x: number;
    y: number;
  }

  const pieces: Piece[] = Array.from(
    board.querySelectorAll("button"),
    (button) => {
      const rect = button.getBoundingClientRect();
      const bounds = board.getBoundingClientRect();
      const art = artworkBounds(button);
      return {
        button,
        art,
        width: rect.width * art.width,
        height: rect.width * art.height,
        size: rect.width,
        x: rect.left - bounds.left + art.left * rect.width,
        y: rect.top - bounds.top + art.top * rect.width,
        vx: 0,
        vy: 0,
        held: false,
      };
    }
  );

  function paint(piece: Piece) {
    piece.button.style.transform = `translate3d(${piece.x - piece.art.left * piece.size}px,${piece.y - piece.art.top * piece.size}px,0)`;
  }

  function tick(time: number) {
    frame = 0;
    const dt = Math.min((time - lastTime) / 1000, 0.032);
    lastTime = time;
    let moving = false;
    for (const piece of pieces) {
      if (piece.held) {
        continue;
      }

      piece.x += piece.vx * dt;
      if (piece.x < 0 || piece.x > width - piece.width) {
        piece.vx *= -0.65;
        piece.x = clamp(piece.x, width - piece.width);
      }

      const floor = height - piece.height;
      piece.vy += 2200 * dt;
      piece.y += piece.vy * dt;
      if (piece.y < 0) {
        piece.y = 0;
        piece.vy *= -0.55;
      }
      if (piece.y >= floor) {
        piece.y = floor;
        piece.vy = piece.vy > 115 ? -piece.vy * 0.52 : 0;
        piece.vx *= Math.exp(-9 * dt);
      }
      if (Math.abs(piece.vx) < 3) {
        piece.vx = 0;
      }
      if (piece.vx || piece.vy || piece.y < floor) {
        moving = true;
      }
      paint(piece);
    }
    if (moving) {
      frame = requestAnimationFrame(tick);
    }
  }

  function wake() {
    if (!visible || frame || reduced.matches) {
      return;
    }
    lastTime = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function bindPiece(piece: Piece) {
    const { button } = piece;
    button.style.left = "0";
    button.style.top = "0";
    button.style.translate = "none";
    paint(piece);
    let startX = 0;
    let startY = 0;
    let offsetX = 0;
    let offsetY = 0;
    let lastMove = 0;
    let dragged = false;

    button.addEventListener("focus", () => {
      button.style.zIndex = String(++layer);
    });
    button.addEventListener("pointerdown", (event) => {
      if (!event.isPrimary || event.button !== 0) {
        return;
      }
      button.focus({ preventScroll: true });
      button.setPointerCapture(event.pointerId);
      piece.held = true;
      piece.vx = 0;
      piece.vy = 0;
      startX = event.clientX;
      startY = event.clientY;
      offsetX = startX - piece.x;
      offsetY = startY - piece.y;
      lastMove = event.timeStamp;
      dragged = false;
    });
    button.addEventListener("pointermove", (event) => {
      if (!(piece.held && event.isPrimary)) {
        return;
      }
      if (
        !dragged &&
        Math.hypot(event.clientX - startX, event.clientY - startY) < 4
      ) {
        return;
      }
      dragged = true;
      const x = clamp(event.clientX - offsetX, width - piece.width);
      const y = clamp(event.clientY - offsetY, height - piece.height);
      const dt = Math.max(8, event.timeStamp - lastMove) / 1000;
      piece.vx = Math.max(-1200, Math.min(1200, (x - piece.x) / dt));
      piece.vy = Math.max(-1200, Math.min(1200, (y - piece.y) / dt));
      lastMove = event.timeStamp;
      piece.x = x;
      piece.y = y;
      paint(piece);
      wake();
    });
    button.addEventListener("lostpointercapture", (event) => {
      piece.held = false;
      if (event.timeStamp - lastMove > 90) {
        piece.vx = 0;
        piece.vy = 0;
      }
      wake();
    });
    button.addEventListener("click", (event) => {
      if (event.detail && dragged) {
        return;
      }
      piece.vy = -Math.sqrt(3000 * (height - piece.height));
      wake();
    });
    button.addEventListener("keydown", (event) => {
      const directions: Record<string, [number, number]> = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      };
      const direction = directions[event.key];
      if (!direction) {
        return;
      }
      event.preventDefault();
      piece.x = clamp(piece.x + direction[0] * 16, width - piece.width);
      piece.y = clamp(piece.y + direction[1] * 16, height - piece.height);
      piece.vy = direction[1] * 600;
      paint(piece);
      wake();
    });
  }

  for (const piece of pieces) {
    bindPiece(piece);
  }

  new ResizeObserver(() => {
    const nextWidth = board.clientWidth;
    const nextHeight = board.clientHeight;
    for (const piece of pieces) {
      const size = piece.button.getBoundingClientRect().width;
      piece.x =
        clamp(piece.x / Math.max(1, width - piece.width), 1) *
        (nextWidth - size * piece.art.width);
      piece.y =
        clamp(piece.y / Math.max(1, height - piece.height), 1) *
        (nextHeight - size * piece.art.height);
      piece.size = size;
      piece.width = size * piece.art.width;
      piece.height = size * piece.art.height;
      paint(piece);
    }
    width = nextWidth;
    height = nextHeight;
    wake();
  }).observe(board);

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) {
      wake();
    } else {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }).observe(board);
}
