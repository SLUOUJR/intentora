import type { AssistantMood } from './assistantStore';
import './assistant.css';

export function Orb({ mood, size }: { mood: AssistantMood; size: number }) {
  return (
    <span className="orb shrink-0" data-mood={mood} style={{ width: size, height: size, fontSize: size / 3 }} aria-hidden="true">
      <span className="orb-eyes">
        <i />
        <i />
      </span>
    </span>
  );
}
