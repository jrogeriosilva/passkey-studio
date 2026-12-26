import type { CSSProperties } from 'react';
import type { Step, Actor } from '../data/types';

const actors: Actor[] = ['rp', 'client', 'auth'];

function stepTone(step: Step): 'ok' | 'accent' | 'flow' {
  if (step.st === 'done') return 'ok';
  if (
    step.st === 'blink' ||
    step.st === 'touch' ||
    step.st === 'scan' ||
    (step.st === 'prompt' && step.who === 'auth' && !step.pkt)
  ) {
    return 'accent';
  }
  return 'flow';
}

export function SequenceDiagram({ steps, index, onSelect, name }: {
  steps: Step[]; index: number; onSelect: (index: number) => void;
  name: string;
}) {
  const labels = ['Relying party', 'Browser', name];
  const currentStep = steps[index];
  const activeActors = new Set<Actor>(
    currentStep?.pkt ? [currentStep.pkt.from, currentStep.pkt.to] : currentStep ? [currentStep.who] : [],
  );
  const currentTone = currentStep ? stepTone(currentStep) : 'flow';

  return <section className="sequence-diagram" aria-label="Interactive ceremony sequence">
    <div className="sequence-workspace"><div className="sequence-canvas">
      <div className="sequence-actors">
        {labels.map((label, idx) => {
          const actor = actors[idx];
          const isActive = activeActors.has(actor);
          return (
            <strong
              key={label}
              data-active={isActive || undefined}
              data-tone={isActive ? currentTone : undefined}
            >
              {label}
            </strong>
          );
        })}
      </div>
      <div className="sequence-timeline">
        <div className="sequence-lifelines" aria-hidden="true">
          {actors.map(actor => (
            <i
              key={actor}
              data-active={activeActors.has(actor) || undefined}
              data-tone={activeActors.has(actor) ? currentTone : undefined}
            />
          ))}
        </div>
        <ol className="sequence-messages">
          {steps.slice(0, index + 1).map((step, i) => {
            const from = actors.indexOf(step.pkt?.from ?? step.who);
            const to = actors.indexOf(step.pkt?.to ?? step.who);
            const tone = stepTone(step);
            return <li key={i} data-insert={step.st === 'inserted' || undefined} data-tone={tone}>
              <button type="button" aria-current={i === index ? 'step' : undefined}
                aria-label={`Step ${i + 1}: ${step.t}`}
                style={{ '--start': `${16.67 + Math.min(from, to) * 33.33}%`, '--span': `${Math.abs(from - to) * 33.33}%`, '--actor': `${16.67 + from * 33.33}%` } as CSSProperties}
                className={`${i === index ? 'current' : i < index ? 'complete' : ''} ${from === to ? 'local-event' : ''} ${to < from ? 'backward' : ''}`}
                onClick={() => onSelect(i)}>
                <span className="sequence-number">{String(i + 1).padStart(2, '0')}</span>
                <span className="sequence-track" aria-hidden="true">
                  <span className={from === to ? 'sequence-local' : 'sequence-arrow'}
                    style={{ left: `${16.67 + Math.min(from, to) * 33.33}%`, width: from === to ? '0' : `${Math.abs(from - to) * 33.33}%` }}>
                    {from !== to && <>
                      <span className="sequence-arrow-guide" />
                      <span className="sequence-arrow-fill" />
                      <i className={to < from ? 'reverse' : ''} />
                      <span className="sequence-packet-rail">
                        <span className="sequence-packet-mover">
                          <b className="sequence-packet" />
                        </span>
                      </span>
                      <span className="sequence-arrival" />
                    </>}
                  </span>
                </span>
                <span className="sequence-message">{step.pkt?.label ?? step.t}</span>
              </button>
            </li>;
          })}
        </ol>
        {index < steps.length - 1 && (
          <p className="sequence-progress-hint" aria-hidden="true">
            Showing {index + 1} of {steps.length} exchanges · Use Next or Play to trace the remaining {steps.length - index - 1} {steps.length - index - 1 === 1 ? 'step' : 'steps'}
          </p>
        )}
      </div>
    </div></div>
  </section>;
}
