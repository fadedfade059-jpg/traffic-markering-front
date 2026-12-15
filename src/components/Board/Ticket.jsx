import React from 'react';
import Logo from '../shared/Logo/Logo';
import styles from './Board.module.css';

// A single decorative ticket. The serration echoes the edges of campaign cards.
export default function Ticket() {
  return (
    <div className={styles.art} aria-hidden="true">
      <div className={styles.paper}>
        <div className={styles.face}>
          <div className={styles.stamp}><Logo withText /><span>getoffer.now</span></div>
          <svg viewBox="0 0 310 148" fill="none" focusable="false">
            <path d="M17 74Q155-46 293 74Q155 194 17 74Z" stroke="currentColor" strokeWidth="17"/>
            <g className={styles.play}>
              <circle cx="155" cy="74" r="52" style={{ fill: 'var(--color-accent)' }}/>
              <path d="M143 52Q139 50 139 55V93Q139 98 144 95L176 77Q181 74 176 71Z" fill="#fff"/>
            </g>
          </svg>
        </div>
        <div className={styles.stub}><div /></div>
      </div>
    </div>
  );
}
