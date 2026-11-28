import { useState } from 'react';
import type { ProposalOption } from '../types/api.js';

type Props = {
  options: [ProposalOption, ProposalOption, ProposalOption, ProposalOption];
  isDevelopmentFixture?: boolean;
  onSelect: (option: ProposalOption) => void;
  onWriteAgain: () => void;
};

/** Renders backend supplied proposals only; this component creates no content of its own. */
export function AiOptionsPanel({ options, isDevelopmentFixture = false, onSelect, onWriteAgain }: Props) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const choice = options.find((option) => option.id === selected);

  return <section className="ai-options" aria-labelledby="ai-options-title">
    <div className="ai-options-heading"><span className="eyebrow">PROPOSTES PER CONSIDERAR</span><h2 id="ai-options-title">Quina et representa?</h2><p>La valoració ajuda a veure possibles efectes. La decisió final és teva.</p></div>
    {isDevelopmentFixture && <p className="fixture-banner">Previsualització local amb dades d’exemple · no és una resposta de la IA</p>}
    <div className="ai-option-list">{options.map((option, index) => option.writeAgain ? <button className="ai-option write-again" key={option.id} onClick={onWriteAgain}><span className="ai-option-number">0{index + 1}</span><span><b>{option.title}</b>{option.description && <small>{option.description}</small>}</span><span aria-hidden="true">↺</span></button> : <article className={`ai-option ${selected === option.id ? 'is-selected' : ''}`} key={option.id}>
      <button className="ai-option-main" onClick={() => setSelected(option.id)} aria-pressed={selected === option.id}>
        <span className="ai-option-number">0{index + 1}</span><span className="ai-option-text"><b>{option.title}</b>{option.description && <small>{option.description}</small>}</span><span className="ai-option-select">{selected === option.id ? 'Triada' : 'Triar'}</span>
      </button>
      {(option.explanation || option.positives?.length || option.limitations?.length || option.characterConsequences?.length) && <>
        <button className="ai-explanation-toggle" aria-controls={`explanation-${option.id}`} aria-expanded={expanded === option.id} onClick={() => setExpanded(expanded === option.id ? null : option.id)}>{expanded === option.id ? 'Amaga la valoració' : 'Veure la valoració'} <span>{expanded === option.id ? '−' : '+'}</span></button>
        <div className="ai-explanation" id={`explanation-${option.id}`} hidden={expanded !== option.id}>
          {option.explanation && <p>{option.explanation}</p>}
          {option.positives?.length ? <div><b>Possibles aspectes positius</b><ul>{option.positives.map((item) => <li key={item}>{item}</li>)}</ul></div> : null}
          {option.limitations?.length ? <div><b>Limitacions a tenir en compte</b><ul>{option.limitations.map((item) => <li key={item}>{item}</li>)}</ul></div> : null}
          {option.characterConsequences?.length ? <div><b>Possibles efectes</b><ul>{option.characterConsequences.map((item, i) => <li key={`${item.characterId}-${i}`}>{item.text}</li>)}</ul></div> : null}
        </div>
      </>}
    </article>)}</div>
    <button className="button button-primary ai-confirm" disabled={!choice?.actionId} onClick={() => choice && onSelect(choice)}>Confirmar aquesta decisió <span>→</span></button>
  </section>;
}
