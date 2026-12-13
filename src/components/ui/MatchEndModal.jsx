import React from 'react';
import { getHeroById } from '../../data/heroesData';

function formatDuration(seconds) {
  const safe = Math.max(0, Math.floor(seconds || 0));
  return `${Math.floor(safe / 60)}m ${String(safe % 60).padStart(2, '0')}s`;
}

export default function MatchEndModal({ result, onPlayAgain, onChangeHero, matchStats }) {
  const hero = getHeroById(result?.heroId || 'warrior');
  const victory = Boolean(result?.victory);

  if (!result) return null;

  return (
    <div className={`match-end-backdrop ${victory ? 'victory' : 'defeat'}`}>
      <div className="match-end-modal">
        <div className="end-banner">
          <span className="end-knot">{victory ? '✧' : '☾'}</span>
          <small>{victory ? 'THE EMBER SHRINE IS SILENT' : 'THE DAWN SHRINE HAS FALLEN'}</small>
          <h2>{victory ? 'VICTORY' : 'DEFEAT'}</h2>
          <p>
            {victory
              ? 'The ancestor stones answer to the Dawn Court. Your name joins the highland ledger.'
              : 'The Ember Court holds the lane. Gather your spirit and write the next verse.'}
          </p>
        </div>

        <div className="end-hero-line" style={{ '--hero-color': hero.color }}>
          <span className="end-hero-glyph">{hero.glyph}</span>
          <div>
            <strong>{hero.name}</strong>
            <small>{hero.title}</small>
          </div>
          <span className={`result-chip ${victory ? 'win' : 'loss'}`}>
            {victory ? 'WIN' : 'LOSS'}
          </span>
        </div>

        <div className="end-stats-grid">
          <div><span>K / D / A</span><strong>{result.kills} / {result.deaths} / {result.assists}</strong></div>
          <div><span>DURATION</span><strong>{formatDuration(result.duration)}</strong></div>
          <div><span>HERO LEVEL</span><strong>{result.level}</strong></div>
          <div><span>GOLD</span><strong>✦ {result.gold}</strong></div>
          <div><span>DAMAGE</span><strong>{result.damageDealt.toLocaleString()}</strong></div>
          <div><span>SHRINE DAMAGE</span><strong>{result.shrineDamage.toLocaleString()}</strong></div>
          <div><span>HEALING</span><strong>{result.healingDone.toLocaleString()}</strong></div>
          <div><span>SOULS</span><strong>{result.score.ally} : {result.score.enemy}</strong></div>
        </div>

        <div className="end-record-line">
          <span>
            Local record: <strong>{matchStats?.wins || 0}W / {matchStats?.losses || 0}L</strong>
          </span>
          <span>
            {result.reason === 'surrender'
              ? 'Match ended by surrender'
              : victory
                ? 'Ember Ancestor Shrine destroyed'
                : 'Dawn Ancestor Shrine destroyed'}
          </span>
        </div>

        <div className="end-actions">
          <button className="primary" onClick={onPlayAgain}>Play Again</button>
          <button onClick={onChangeHero}>Change Hero</button>
        </div>
      </div>
    </div>
  );
}
