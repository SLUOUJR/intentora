import type { Thumbnail } from '../../api/projects';

export function ProjectThumbnail({ thumbnail }: { thumbnail: Thumbnail }) {
  return (
    <svg viewBox={`0 0 ${thumbnail.width} ${thumbnail.height}`} preserveAspectRatio="xMidYMin slice" className="h-full w-full" aria-hidden="true">
      <rect width={thumbnail.width} height={thumbnail.height} fill={thumbnail.background} />
      {thumbnail.shapes.map((shape, index) =>
        shape.kind === 'line' ? (
          <rect key={index} x={shape.x} y={shape.y} width={Math.max(shape.width, 4)} height={Math.max(shape.height, 4)} fill="#ffffff" opacity={0.25} />
        ) : (
          <rect
            key={index}
            x={shape.x}
            y={shape.y}
            width={shape.width}
            height={shape.height}
            rx={12}
            fill={shape.kind === 'text' ? '#ffffff' : (shape.fill ?? 'none')}
            opacity={shape.kind === 'text' ? 0.18 : 0.9}
            stroke={shape.fill ? 'none' : '#ffffff'}
            strokeOpacity={0.14}
            strokeWidth={4}
          />
        ),
      )}
    </svg>
  );
}
