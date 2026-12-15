export default {
  type: 'section',
  id: 'menu',
  classes: ['menu-screen', 'hide'],
  attrs: { 'aria-label': 'Breach main menu' },
  children: [
    {
      type: 'div',
      id: 'menuShell',
      classes: ['front-shell'],
      attrs: { 'data-deploy-mode': 'play' },
      children: [
        {
          type: 'header',
          classes: ['front-header'],
          children: [
            {
              type: 'div',
              classes: ['menu-brand'],
              children: [
                {
                  type: 'div',
                  classes: ['menu-logo'],
                  children: [
                    {
                      type: 'svg',
                      classes: ['brand-icon'],
                      children: [{ type: 'use', attrs: { href: '#i-mark' } }],
                    },
                  ],
                },
                {
                  type: 'div',
                  children: [
                    { type: 'strong', children: [{ type: '#text', text: 'BREACH' }] },
                    { type: 'span', attrs: { 'data-app-version': '' } },
                  ],
                },
              ],
            },
            {
              type: 'div',
              classes: ['front-profile'],
              children: [
                {
                  type: 'label',
                  children: [
                    { type: 'span', children: [{ type: '#text', text: 'CALLSIGN' }] },
                    {
                      type: 'button',
                      id: 'nameInput',
                      classes: ['input', 'game-text-field'],
                      attrs: {
                        'data-game-control': 'text',
                        'data-maxlength': '18',
                        'data-placeholder': 'Player',
                        'data-text-mode': 'callsign',
                        'data-value': '',
                        type: 'button',
                      },
                      children: [
                        {
                          type: 'span',
                          classes: ['game-control-value'],
                          attrs: { 'data-control-value': '' },
                          children: [{ type: '#text', text: 'Player' }],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
            {
              type: 'div',
              classes: ['menu-actions'],
              children: [
                {
                  type: 'button',
                  id: 'musicBtn',
                  classes: ['square-btn'],
                  attrs: { 'aria-label': 'Mute all audio' },
                  children: [
                    {
                      type: 'svg',
                      classes: ['ui-icon'],
                      children: [{ type: 'use', id: 'musicIconUse', attrs: { href: '#i-sound' } }],
                    },
                  ],
                },
                {
                  type: 'button',
                  id: 'settingsBtn',
                  classes: ['square-btn'],
                  attrs: { 'aria-label': 'Settings' },
                  children: [
                    {
                      type: 'svg',
                      classes: ['ui-icon'],
                      children: [{ type: 'use', attrs: { href: '#i-settings' } }],
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          type: 'div',
          classes: ['front-body'],
          children: [
            {
              type: 'nav',
              classes: ['front-nav', 'native-legacy-tabs'],
              attrs: {
                'aria-label': 'Multiplayer menu',
                'data-controller-primary-tabs': 'true',
                role: 'tablist',
                hidden: '',
              },
              children: [
                {
                  type: 'button',
                  classes: ['front-nav-button', 'active'],
                  attrs: { 'aria-selected': 'true', 'data-deploy-tab': 'create', role: 'tab', type: 'button' },
                  children: [
                    {
                      type: 'svg',
                      classes: ['ui-icon'],
                      children: [{ type: 'use', attrs: { href: '#i-plus' } }],
                    },
                    {
                      type: 'span',
                      children: [{ type: 'strong', children: [{ type: '#text', text: 'HOST' }] }],
                    },
                  ],
                },
                {
                  type: 'button',
                  classes: ['front-nav-button'],
                  attrs: { 'aria-selected': 'false', 'data-deploy-tab': 'join', role: 'tab', type: 'button' },
                  children: [
                    {
                      type: 'svg',
                      classes: ['ui-icon'],
                      children: [{ type: 'use', attrs: { href: '#i-enter' } }],
                    },
                    {
                      type: 'span',
                      children: [{ type: 'strong', children: [{ type: '#text', text: 'JOIN' }] }],
                    },
                  ],
                },
                {
                  type: 'button',
                  classes: ['front-nav-button'],
                  attrs: { 'aria-selected': 'false', 'data-deploy-tab': 'live', role: 'tab', type: 'button' },
                  children: [
                    { type: 'span', classes: ['live-dot'] },
                    {
                      type: 'span',
                      children: [{ type: 'strong', children: [{ type: '#text', text: 'BROWSE' }] }],
                    },
                    { type: 'b', id: 'matchCount', classes: ['tab-count'] },
                  ],
                },
              ],
            },
            {
              type: 'section',
              classes: ['front-content'],
              children: [
                {
                  type: 'div',
                  classes: ['deploy-view', 'front-create'],
                  attrs: { 'aria-hidden': 'false', 'data-deploy-view': 'create' },
                  children: [
                    {
                      type: 'div',
                      classes: ['front-hero', 'front-action-only'],
                      children: [
                        {
                          type: 'button',
                          id: 'createBtn',
                          classes: ['deploy-button', 'primary'],
                          text: 'Host a match',
                        },
                      ],
                    },
                  ],
                },
                {
                  type: 'div',
                  classes: ['deploy-view', 'front-join'],
                  attrs: { 'aria-hidden': 'false', 'data-deploy-view': 'join' },
                  children: [
                    {
                      type: 'div',
                      classes: ['join-panel', 'join-action-only'],
                      children: [
                        {
                          type: 'div',
                          classes: ['join-controls'],
                          children: [
                            {
                              type: 'button',
                              id: 'codeInput',
                              classes: ['input', 'code-input', 'game-text-field'],
                              attrs: {
                                'aria-label': 'Match code',
                                'data-game-control': 'text',
                                'data-maxlength': '5',
                                'data-placeholder': '4 OR 5 CHARACTERS',
                                'data-text-mode': 'code',
                                'data-value': '',
                                type: 'button',
                              },
                              children: [
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: 'ABCD' }],
                                },
                              ],
                            },
                            {
                              type: 'button',
                              id: 'joinBtn',
                              classes: ['deploy-button', 'primary'],
                              text: 'Join',
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
                {
                  type: 'div',
                  classes: ['deploy-view', 'front-live'],
                  attrs: { 'aria-hidden': 'false', 'data-deploy-view': 'live' },
                  children: [
                    {
                      type: 'div',
                      classes: ['live-toolbar', 'live-toolbar-actions'],
                      children: [
                        {
                          type: 'button',
                          id: 'refreshBtn',
                          classes: ['small-btn'],
                          attrs: { type: 'button' },
                          text: 'Refresh',
                        },
                      ],
                    },
                    {
                      type: 'div',
                      id: 'matchList',
                      classes: ['match-list'],
                      attrs: { 'aria-live': 'polite' },
                      children: [
                        {
                          type: 'div',
                          classes: ['empty'],
                          children: [{ type: '#text', text: 'Loading live matches…' }],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          type: 'footer',
          id: 'menuStatus',
          classes: ['menu-status'],
          attrs: { 'aria-live': 'polite', role: 'status' },
        },
        {
          type: 'nav',
          id: 'nativeGlobalNav',
          classes: ['native-global-nav'],
          attrs: { 'aria-label': 'Main navigation', 'data-controller-primary-tabs': 'true', role: 'tablist' },
          children: [
            {
              type: 'button',
              id: 'nativePlayTab',
              classes: ['native-global-tab', 'active'],
              attrs: { type: 'button', role: 'tab', 'aria-selected': 'true' },
              text: 'Play',
            },
            {
              type: 'button',
              id: 'nativeLoadoutTab',
              classes: ['native-global-tab'],
              attrs: { type: 'button', role: 'tab', 'aria-selected': 'false' },
              text: 'Loadout',
            },
            {
              type: 'button',
              id: 'nativeBuilderTab',
              classes: ['native-global-tab'],
              attrs: { type: 'button', role: 'tab', 'aria-selected': 'false' },
              text: 'Builder',
            },
            {
              type: 'button',
              id: 'nativeSettingsTab',
              classes: ['native-global-tab'],
              attrs: { type: 'button', role: 'tab', 'aria-selected': 'false' },
              text: 'Settings',
            },
          ],
        },
      ],
    },
  ],
};
