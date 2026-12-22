import { useEffect, useRef, type CSSProperties } from 'react';
import { fontWeightOf, shadowOf, textAlignOf, withOpacity } from '../../model/appearance';
import { fontSizeFor, HEADING_SIZE, VIEWPORT_WIDTH, type Animation, type Behavior, type CanvasElement, type DesignTokens, type Viewport } from '../../model/schema';

const EASING_CSS: Record<Behavior['animation']['easing'], string> = {
  ease: 'ease',
  easeIn: 'ease-in',
  easeOut: 'ease-out',
  easeInOut: 'ease-in-out',
  linear: 'linear',
  spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
};

const TRAVEL = '2.2cqw';

function entrance(animation: Animation, direction: 'ltr' | 'rtl'): Keyframe[] {
  const start = direction === 'ltr' ? '-' : '';
  const end = direction === 'ltr' ? '' : '-';
  const from: Record<Animation, string> = {
    none: 'none',
    fade: 'none',
    slideUp: `translateY(${TRAVEL})`,
    slideDown: `translateY(-${TRAVEL})`,
    slideFromStart: `translateX(${start}${TRAVEL})`,
    slideFromEnd: `translateX(${end}${TRAVEL})`,
    scale: 'scale(0.92)',
    bounce: `translateY(${TRAVEL})`,
  };
  const first: Keyframe = { opacity: 0, transform: from[animation] };
  const last: Keyframe = { opacity: 1, transform: 'none' };
  return animation === 'bounce' ? [first, { opacity: 1, transform: 'translateY(-0.5cqw)', offset: 0.6 }, last] : [first, last];
}

export interface PlayStep {
  element: CanvasElement;
  startMs: number;
  durationMs: number;
}

// A lightweight HTML rendering of a page. Sizes use container units, so the same
// markup scales from a thumbnail to a full panel without measuring anything.
export function PagePreview({
  elements,
  viewport,
  height,
  direction,
  tokens,
  highlightId = null,
  play = null,
  className = '',
}: {
  elements: CanvasElement[];
  viewport: Viewport;
  height: number;
  direction: 'ltr' | 'rtl';
  tokens: DesignTokens;
  highlightId?: string | null;
  play?: { run: number; steps: PlayStep[] } | null;
  className?: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const width = VIEWPORT_WIDTH[viewport];
  const size = (value: number) => `${(value / width) * 100}cqw`;

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !play) return;
    const animations = play.steps.flatMap(({ element, startMs, durationMs }) => {
      const node = root.querySelector(`[data-element="${CSS.escape(element.id)}"]`);
      const { type, easing } = element.behavior.animation;
      return node ? [node.animate(entrance(type, direction), { delay: startMs, duration: Math.max(durationMs, 1), easing: EASING_CSS[easing], fill: 'backwards' })] : [];
    });
    return () => animations.forEach((animation) => animation.cancel());
  }, [play, direction]);

  return (
    <div className={`overflow-hidden [container-type:inline-size] ${className}`} style={{ background: tokens.colors.background }} aria-hidden="true">
      <div ref={rootRef} className="relative w-full overflow-hidden" dir={direction} style={{ height: size(height) }}>
        {elements.map((element) => {
          const frame = element.frames[viewport];
          if (!frame) return null;
          const fontSize = fontSizeFor(element.style, viewport);
          const { style } = element;
          const visible = (hex: string) => withOpacity(hex, style.opacity);
          const shadow = element.shape === 'rect' || element.shape === 'image' ? shadowOf(style) : null;
          const box: CSSProperties = {
            left: size(frame.x),
            top: size(frame.y),
            width: size(frame.width),
            height: size(Math.max(frame.height, 1)),
            borderRadius: size(element.style.radius),
            background: element.shape === 'line' ? (style.stroke ? visible(style.stroke) : undefined) : !style.fill ? undefined : (style.gradient ? `linear-gradient(${style.gradient.angle}deg, ${visible(style.fill)}, ${visible(style.gradient.to)})` : visible(style.fill)),
            border: element.shape === 'line' ? undefined : element.style.stroke ? `1px solid ${visible(element.style.stroke)}` : element.shape === 'rect' && !element.style.fill ? `1px dashed ${tokens.colors.muted}` : undefined,
            boxShadow: shadow ? `0 ${size(shadow.y)} ${size(shadow.blur)} ${shadow.color}` : undefined,
            outline: element.id === highlightId ? '2px solid var(--color-signal)' : undefined,
          };
          const text: CSSProperties = {
            color: element.shape === 'text' ? visible(style.textColor) : style.textColor,
            fontSize: size(fontSize),
            fontFamily: `"${element.style.fontSize >= HEADING_SIZE ? tokens.fonts.heading : tokens.fonts.body}", var(--font-sans)`,
            fontWeight: fontWeightOf(style),
            lineHeight: style.lineHeight,
            textAlign: textAlignOf(element, direction),
            flex: 1,
            padding: element.shape === 'text' ? 0 : size(12),
          };
          return (
            <div key={element.id} data-element={element.id} className={`absolute flex overflow-hidden ${element.shape === 'text' ? 'items-start' : 'items-center'}`} style={box}>
              {element.imageData && <img src={element.imageData} alt="" className="absolute inset-0 size-full object-cover" style={{ opacity: style.opacity / 100 }} />}
              {element.shape === 'image' && !element.imageData && <span className="absolute inset-0" style={{ background: `linear-gradient(135deg, ${tokens.colors.secondary}, ${tokens.colors.surface})` }} />}
              {element.text && element.shape !== 'image' && element.shape !== 'line' && <span style={text}>{element.text}</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
