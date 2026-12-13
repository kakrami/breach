export default {
  type: 'section',
  id: 'pause',
  classes: ['pause-screen', 'hide'],
  attrs: { 'aria-label': 'Match menu' },
  children: [
    {
      type: 'div',
      classes: ['pause-card'],
      children: [
        {
          type: 'header',
          children: [
            {
              type: 'div',
              children: [
                { type: 'h1', children: [{ type: '#text', text: 'PAUSED' }] },
                {
                  type: 'div',
                  classes: ['pause-context'],
                  children: [
                    { type: 'span', id: 'pauseRoom', children: [{ type: '#text', text: 'HIGHLANDS · TDM' }] },
                    { type: 'span', id: 'pauseLoadout', children: [{ type: '#text', text: 'CLASS 1' }] },
                  ],
                },
              ],
            },
            {
              type: 'span',
              id: 'pauseTeamBadge',
              classes: ['pause-team'],
              children: [{ type: '#text', text: 'ALPHA' }],
            },
          ],
        },
        { type: 'p', id: 'pauseOrientationMessage', text: '' },
        {
          type: 'button',
          id: 'resumeBtn',
          classes: ['resume-btn', 'primary'],
          children: [
            { type: 'svg', classes: ['ui-icon'], children: [{ type: 'use', attrs: { href: '#i-play' } }] },
            { type: 'span', children: [{ type: '#text', text: 'RESUME MATCH' }] },
          ],
        },
        {
          type: 'div',
          classes: ['pause-actions', 'pause-actions-all'],
          attrs: { 'aria-label': 'Match actions' },
          children: [
            {
              type: 'button',
              id: 'pauseLoadoutBtn',
              classes: ['secondary-btn'],
              children: [
                {
                  type: 'svg',
                  classes: ['mini-icon'],
                  children: [{ type: 'use', attrs: { href: '#i-loadout' } }],
                },
                { type: 'span', children: [{ type: '#text', text: 'Change Loadout' }] },
              ],
            },
            {
              type: 'button',
              id: 'nativePausePlayersBtn',
              classes: ['secondary-btn'],
              attrs: { type: 'button' },
              text: 'Players',
            },
            {
              type: 'button',
              id: 'teamSwitchBtn',
              classes: ['secondary-btn'],
              children: [
                {
                  type: 'svg',
                  classes: ['mini-icon'],
                  children: [{ type: 'use', attrs: { href: '#i-team' } }],
                },
                { type: 'span', id: 'teamSwitchText', children: [{ type: '#text', text: 'Switch Team' }] },
              ],
            },
            {
              type: 'button',
              id: 'copyBtn',
              classes: ['secondary-btn'],
              children: [
                {
                  type: 'svg',
                  classes: ['mini-icon'],
                  children: [{ type: 'use', attrs: { href: '#i-copy' } }],
                },
                { type: 'span', children: [{ type: '#text', text: 'Invite Players' }] },
              ],
            },
            {
              type: 'button',
              id: 'pauseSettingsBtn',
              classes: ['secondary-btn'],
              children: [
                {
                  type: 'svg',
                  classes: ['mini-icon'],
                  children: [{ type: 'use', attrs: { href: '#i-settings' } }],
                },
                { type: 'span', children: [{ type: '#text', text: 'Settings' }] },
              ],
            },
            {
              type: 'button',
              id: 'pauseDiagnosticsBtn',
              classes: ['secondary-btn'],
              children: [
                {
                  type: 'svg',
                  classes: ['mini-icon'],
                  children: [{ type: 'use', attrs: { href: '#i-download' } }],
                },
                { type: 'span', children: [{ type: '#text', text: 'Download Diagnostics' }] },
              ],
            },
            {
              type: 'button',
              id: 'adminBtn',
              classes: ['secondary-btn', 'hide'],
              children: [
                {
                  type: 'svg',
                  classes: ['mini-icon'],
                  children: [{ type: 'use', attrs: { href: '#i-shield' } }],
                },
                { type: 'span', children: [{ type: '#text', text: 'Host Options' }] },
              ],
            },
          ],
        },
        {
          type: 'div',
          classes: ['pause-leave'],
          children: [
            {
              type: 'button',
              id: 'leaveBtn',
              classes: ['secondary-btn', 'danger'],
              children: [
                {
                  type: 'svg',
                  classes: ['mini-icon'],
                  children: [{ type: 'use', attrs: { href: '#i-exit' } }],
                },
                { type: 'span', children: [{ type: '#text', text: 'Leave Match' }] },
              ],
            },
          ],
        },
      ],
    },
  ],
};
