export default {
  type: 'section',
  id: 'lobbyScreen',
  classes: ['lobby-screen', 'hide'],
  attrs: { 'aria-label': 'Match lobby' },
  children: [
    {
      type: 'div',
      classes: ['lobby-shell'],
      children: [
        {
          type: 'header',
          classes: ['lobby-header'],
          children: [
            {
              type: 'div',
              classes: ['lobby-title'],
              children: [
                { type: 'div', classes: ['eyebrow'], children: [{ type: '#text', text: 'LOBBY CODE' }] },
                {
                  type: 'div',
                  classes: ['lobby-room-line'],
                  children: [
                    { type: 'h1', id: 'lobbyRoomCode', children: [{ type: '#text', text: '----' }] },
                    {
                      type: 'span',
                      id: 'lobbyModeBadge',
                      classes: ['lobby-mode-badge'],
                      children: [{ type: '#text', text: 'TEAM DEATHMATCH' }],
                    },
                    { type: 'span', classes: ['lobby-version'], attrs: { 'data-app-version': '' } },
                  ],
                },
              ],
            },
            {
              type: 'div',
              classes: ['lobby-header-actions'],
              children: [
                {
                  type: 'button',
                  id: 'lobbySettingsBtn',
                  classes: ['square-btn'],
                  attrs: { 'aria-label': 'Player settings' },
                  children: [
                    {
                      type: 'svg',
                      classes: ['ui-icon'],
                      children: [{ type: 'use', attrs: { href: '#i-settings' } }],
                    },
                  ],
                },
                {
                  type: 'button',
                  id: 'lobbyCopyBtn',
                  classes: ['secondary-btn'],
                  children: [
                    {
                      type: 'svg',
                      classes: ['mini-icon'],
                      children: [{ type: 'use', attrs: { href: '#i-copy' } }],
                    },
                    { type: 'span', children: [{ type: '#text', text: 'INVITE' }] },
                  ],
                },
                {
                  type: 'button',
                  id: 'lobbyLeaveBtn',
                  classes: ['secondary-btn', 'danger'],
                  children: [
                    {
                      type: 'svg',
                      classes: ['mini-icon'],
                      children: [{ type: 'use', attrs: { href: '#i-exit' } }],
                    },
                    { type: 'span', children: [{ type: '#text', text: 'LEAVE LOBBY' }] },
                  ],
                },
              ],
            },
          ],
        },
        {
          type: 'div',
          classes: ['lobby-main'],
          children: [
            {
              type: 'div',
              classes: ['lobby-side-stack'],
              children: [
                {
                  type: 'div',
                  classes: ['lobby-side-tabs'],
                  attrs: {
                    'aria-label': 'Lobby panels',
                    'data-controller-primary-tabs': 'true',
                    role: 'tablist',
                  },
                  children: [
                    {
                      type: 'button',
                      classes: ['lobby-side-tab', 'active'],
                      attrs: {
                        'aria-selected': 'true',
                        'data-lobby-side-tab': 'players',
                        role: 'tab',
                        type: 'button',
                      },
                      children: [{ type: '#text', text: 'PLAYERS' }],
                    },
                    {
                      type: 'button',
                      classes: ['lobby-side-tab'],
                      attrs: {
                        'aria-selected': 'false',
                        'data-lobby-side-tab': 'match',
                        role: 'tab',
                        type: 'button',
                      },
                      children: [{ type: '#text', text: 'MATCH' }],
                    },
                    {
                      type: 'button',
                      classes: ['lobby-side-tab'],
                      attrs: {
                        'aria-selected': 'false',
                        'data-lobby-side-tab': 'map',
                        role: 'tab',
                        type: 'button',
                      },
                      text: 'Maps',
                    },
                    {
                      type: 'button',
                      classes: ['lobby-side-tab'],
                      attrs: {
                        'aria-selected': 'false',
                        'data-lobby-side-tab': 'loadout',
                        role: 'tab',
                        type: 'button',
                      },
                      text: 'Loadout',
                    },
                    {
                      type: 'button',
                      id: 'lobbyCheatsTab',
                      classes: ['lobby-side-tab', 'hide'],
                      attrs: {
                        'aria-selected': 'false',
                        'data-lobby-side-tab': 'cheats',
                        role: 'tab',
                        type: 'button',
                      },
                      children: [{ type: '#text', text: 'HOST OPTIONS' }],
                    },
                  ],
                },
                {
                  type: 'section',
                  classes: ['lobby-side-view', 'lobby-roster-panel', 'active'],
                  attrs: { 'data-lobby-side-view': 'players' },
                  children: [
                    {
                      type: 'div',
                      classes: ['lobby-player-toolbar'],
                      children: [
                        {
                          type: 'span',
                          id: 'lobbyPlayerCount',
                          classes: ['lobby-count'],
                          children: [{ type: '#text', text: '1/8 PLAYERS · 0/16 BOTS' }],
                        },
                        {
                          type: 'label',
                          id: 'lobbyBotDifficultyWrap',
                          classes: ['lobby-bot-difficulty-inline', 'hide'],
                          children: [
                            { type: 'span', children: [{ type: '#text', text: 'BOT DIFFICULTY' }] },
                            {
                              type: 'div',
                              id: 'lobbyBotDifficulty',
                              classes: ['input', 'game-control', 'game-cycle'],
                              attrs: {
                                'aria-label': 'Bot difficulty',
                                'data-game-control': 'cycle',
                                'data-options':
                                  '[{"value":"easy","label":"Easy"},{"value":"normal","label":"Normal"},{"value":"hard","label":"Hard"},{"value":"elite","label":"Elite"}]',
                                'data-value': 'easy',
                                role: 'combobox',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '‹' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: 'Easy' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '›' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'div',
                          id: 'lobbyZombieInfo',
                          classes: ['lobby-zombie-info', 'hide'],
                          children: [
                            {
                              type: '#text',
                              text: 'SURVIVAL · Melee zombies return each wave · Team wipe ends the run',
                            },
                          ],
                        },
                      ],
                    },
                    { type: 'div', id: 'lobbyRoster', classes: ['lobby-roster'] },
                  ],
                },
                {
                  type: 'div',
                  classes: ['lobby-side-view'],
                  attrs: { 'data-lobby-side-view': 'match', hidden: '' },
                  children: [
                    {
                      type: 'section',
                      classes: ['lobby-setup-panel'],
                      children: [
                        {
                          type: 'div',
                          id: 'lobbyHostSetup',
                          classes: ['lobby-host-setup', 'hide'],
                          children: [
                            {
                              type: 'div',
                              classes: ['lobby-match-grid'],
                              children: [
                                {
                                  type: 'section',
                                  classes: ['lobby-match-card', 'lobby-match-rules-card'],
                                  children: [
                                    {
                                      type: 'div',
                                      classes: ['lobby-card-title'],
                                      children: [
                                        { type: 'strong', children: [{ type: '#text', text: 'RULES' }] },
                                      ],
                                    },
                                    {
                                      type: 'div',
                                      classes: ['lobby-control-group', 'compact-group'],
                                      children: [
                                        { type: 'span', children: [{ type: '#text', text: 'GAME MODE' }] },
                                        {
                                          type: 'div',
                                          classes: ['lobby-mode-picker'],
                                          children: [
                                            {
                                              type: 'button',
                                              attrs: { 'data-lobby-mode-choice': 'tdm', type: 'button' },
                                              children: [{ type: '#text', text: 'TEAM DEATHMATCH' }],
                                            },
                                            {
                                              type: 'button',
                                              attrs: { 'data-lobby-mode-choice': 'ffa', type: 'button' },
                                              children: [{ type: '#text', text: 'FREE FOR ALL' }],
                                            },
                                            {
                                              type: 'button',
                                              attrs: { 'data-lobby-mode-choice': 'sandbox', type: 'button' },
                                              children: [{ type: '#text', text: 'SANDBOX' }],
                                            },
                                            {
                                              type: 'button',
                                              attrs: { 'data-lobby-mode-choice': 'moon', type: 'button' },
                                              children: [{ type: '#text', text: 'MOON DEATHMATCH' }],
                                            },
                                            {
                                              type: 'button',
                                              attrs: { 'data-lobby-mode-choice': 'infection', type: 'button' },
                                              children: [{ type: '#text', text: 'INFECTION' }],
                                            },
                                            {
                                              type: 'button',
                                              attrs: { 'data-lobby-mode-choice': 'zombies', type: 'button' },
                                              children: [{ type: '#text', text: 'ZOMBIE WAVES' }],
                                            },
                                          ],
                                        },
                                      ],
                                    },
                                    {
                                      type: 'div',
                                      classes: ['lobby-setup-row', 'lobby-rules-row'],
                                      children: [
                                        {
                                          type: 'label',
                                          attrs: { hidden: '', 'aria-hidden': 'true' },
                                          children: [
                                            { type: 'span', children: [{ type: '#text', text: 'MOD' }] },
                                            {
                                              type: 'div',
                                              id: 'lobbyMod',
                                              classes: ['input', 'game-control', 'game-cycle'],
                                              attrs: {
                                                'aria-label': 'Match mod',
                                                'data-game-control': 'cycle',
                                                'data-options':
                                                  '[{"value":"normal","label":"Normal"},{"value":"moon","label":"Moon"}]',
                                                'data-value': 'normal',
                                                role: 'combobox',
                                                tabindex: '0',
                                              },
                                              children: [
                                                {
                                                  type: 'button',
                                                  classes: ['game-control-arrow'],
                                                  attrs: {
                                                    'data-control-step': '-1',
                                                    tabindex: '-1',
                                                    type: 'button',
                                                  },
                                                  children: [{ type: '#text', text: '‹' }],
                                                },
                                                {
                                                  type: 'span',
                                                  classes: ['game-control-value'],
                                                  attrs: { 'data-control-value': '' },
                                                  children: [{ type: '#text', text: 'Normal' }],
                                                },
                                                {
                                                  type: 'button',
                                                  classes: ['game-control-arrow'],
                                                  attrs: {
                                                    'data-control-step': '1',
                                                    tabindex: '-1',
                                                    type: 'button',
                                                  },
                                                  children: [{ type: '#text', text: '›' }],
                                                },
                                              ],
                                            },
                                          ],
                                        },
                                        {
                                          type: 'label',
                                          children: [
                                            { type: 'span', children: [{ type: '#text', text: 'MINIMAP' }] },
                                            {
                                              type: 'div',
                                              id: 'lobbyMinimapMode',
                                              classes: ['input', 'game-control', 'game-cycle'],
                                              attrs: {
                                                'aria-label': 'Minimap mode',
                                                'data-game-control': 'cycle',
                                                'data-options':
                                                  '[{"value":"standard","label":"Standard"},{"value":"all","label":"Always On"},{"value":"directional","label":"Directional"}]',
                                                'data-value': 'standard',
                                                role: 'combobox',
                                                tabindex: '0',
                                              },
                                              children: [
                                                {
                                                  type: 'button',
                                                  classes: ['game-control-arrow'],
                                                  attrs: {
                                                    'data-control-step': '-1',
                                                    tabindex: '-1',
                                                    type: 'button',
                                                  },
                                                  children: [{ type: '#text', text: '‹' }],
                                                },
                                                {
                                                  type: 'span',
                                                  classes: ['game-control-value'],
                                                  attrs: { 'data-control-value': '' },
                                                  children: [{ type: '#text', text: 'Standard' }],
                                                },
                                                {
                                                  type: 'button',
                                                  classes: ['game-control-arrow'],
                                                  attrs: {
                                                    'data-control-step': '1',
                                                    tabindex: '-1',
                                                    type: 'button',
                                                  },
                                                  children: [{ type: '#text', text: '›' }],
                                                },
                                              ],
                                            },
                                          ],
                                        },
                                        {
                                          type: 'label',
                                          id: 'lobbyScoreWrap',
                                          children: [
                                            {
                                              type: 'span',
                                              children: [{ type: '#text', text: 'SCORE LIMIT' }],
                                            },
                                            {
                                              type: 'div',
                                              id: 'lobbyScoreLimit',
                                              classes: ['input', 'game-control', 'game-stepper'],
                                              attrs: {
                                                'data-game-control': 'stepper',
                                                'data-max': '100',
                                                'data-min': '5',
                                                'data-step': '5',
                                                'data-value': '5',
                                                role: 'spinbutton',
                                                tabindex: '0',
                                              },
                                              children: [
                                                {
                                                  type: 'button',
                                                  classes: ['game-control-arrow'],
                                                  attrs: {
                                                    'data-control-step': '-1',
                                                    tabindex: '-1',
                                                    type: 'button',
                                                  },
                                                  children: [{ type: '#text', text: '−' }],
                                                },
                                                {
                                                  type: 'span',
                                                  classes: ['game-control-value'],
                                                  attrs: { 'data-control-value': '' },
                                                  children: [{ type: '#text', text: '5' }],
                                                },
                                                {
                                                  type: 'button',
                                                  classes: ['game-control-arrow'],
                                                  attrs: {
                                                    'data-control-step': '1',
                                                    tabindex: '-1',
                                                    type: 'button',
                                                  },
                                                  children: [{ type: '#text', text: '+' }],
                                                },
                                              ],
                                            },
                                          ],
                                        },
                                        {
                                          type: 'label',
                                          id: 'lobbyTimeWrap',
                                          children: [
                                            { type: 'span', children: [{ type: '#text', text: 'TIME LIMIT' }] },
                                            {
                                              type: 'div',
                                              id: 'lobbyTimeLimit',
                                              classes: ['input', 'game-control', 'game-stepper'],
                                              attrs: {
                                                'data-game-control': 'stepper',
                                                'data-max': '30',
                                                'data-min': '2',
                                                'data-step': '1',
                                                'data-value': '2',
                                                role: 'spinbutton',
                                                tabindex: '0',
                                              },
                                              children: [
                                                {
                                                  type: 'button',
                                                  classes: ['game-control-arrow'],
                                                  attrs: {
                                                    'data-control-step': '-1',
                                                    tabindex: '-1',
                                                    type: 'button',
                                                  },
                                                  children: [{ type: '#text', text: '−' }],
                                                },
                                                {
                                                  type: 'span',
                                                  classes: ['game-control-value'],
                                                  attrs: { 'data-control-value': '' },
                                                  children: [{ type: '#text', text: '2' }],
                                                },
                                                {
                                                  type: 'button',
                                                  classes: ['game-control-arrow'],
                                                  attrs: {
                                                    'data-control-step': '1',
                                                    tabindex: '-1',
                                                    type: 'button',
                                                  },
                                                  children: [{ type: '#text', text: '+' }],
                                                },
                                              ],
                                            },
                                          ],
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
                          type: 'div',
                          id: 'lobbyGuestSetup',
                          classes: ['lobby-guest-setup'],
                          children: [
                            {
                              type: 'strong',
                              id: 'lobbyGuestMode',
                              children: [{ type: '#text', text: 'TEAM DEATHMATCH' }],
                            },
                            {
                              type: 'span',
                              id: 'lobbyGuestBots',
                              children: [{ type: '#text', text: '0 bots · Normal' }],
                            },
                            {
                              type: 'span',
                              id: 'lobbyGuestRules',
                              children: [{ type: '#text', text: 'First 30 · 8 min' }],
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
                {
                  type: 'div',
                  classes: ['lobby-side-view', 'lobby-map-view'],
                  attrs: { 'data-lobby-side-view': 'map', hidden: '' },
                  children: [
                    {
                      type: 'section',
                      classes: ['lobby-map-panel'],
                      children: [
                        {
                          type: 'div',
                          classes: ['lobby-map-toolbar'],
                          children: [
                            {
                              type: 'div',
                              classes: ['lobby-map-gallery-head'],
                              children: [
                                {
                                  type: 'div',
                                  classes: ['lobby-map-gallery-tabs'],
                                  children: [
                                    {
                                      type: 'button',
                                      classes: ['lobby-map-gallery-tab', 'active'],
                                      attrs: { 'data-map-gallery-tab': 'official', type: 'button' },
                                      children: [{ type: '#text', text: 'OFFICIAL' }],
                                    },
                                    {
                                      type: 'button',
                                      classes: ['lobby-map-gallery-tab'],
                                      attrs: { 'data-map-gallery-tab': 'mine', type: 'button' },
                                      children: [{ type: '#text', text: 'MY MAPS' }],
                                    },
                                  ],
                                },
                                {
                                  type: 'div',
                                  classes: ['lobby-map-gallery-actions'],
                                  children: [
                                    {
                                      type: 'button',
                                      id: 'lobbyEditMapBtn',
                                      classes: ['secondary-btn', 'lobby-map-edit'],
                                      attrs: { type: 'button', disabled: '' },
                                      children: [{ type: '#text', text: 'EDIT' }],
                                    },
                                    {
                                      type: 'button',
                                      id: 'lobbyDeleteMapBtn',
                                      classes: ['secondary-btn', 'danger', 'lobby-map-delete'],
                                      attrs: { type: 'button', disabled: '' },
                                      children: [{ type: '#text', text: 'DELETE' }],
                                    },
                                    {
                                      type: 'button',
                                      id: 'lobbyCreateMapBtn',
                                      classes: ['secondary-btn', 'lobby-map-create'],
                                      attrs: { type: 'button' },
                                      children: [{ type: '#text', text: '+ CREATE MAP' }],
                                    },
                                  ],
                                },
                              ],
                            },
                            { type: 'p', id: 'mapBuilderError', attrs: { role: 'alert', hidden: '' } },
                            {
                              type: 'div',
                              id: 'lobbyMapGallery',
                              classes: ['lobby-map-choice-grid'],
                              attrs: { 'aria-label': 'Map selection' },
                            },
                            { type: 'div', classes: ['lobby-custom-map-tools'] },
                          ],
                        },
                        {
                          type: 'div',
                          classes: ['lobby-map-canvas-wrap'],
                          children: [
                            {
                              type: 'canvas',
                              id: 'lobbyMapPreview',
                              attrs: { 'aria-label': 'Full map overview' },
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
                {
                  type: 'div',
                  classes: ['lobby-side-view', 'lobby-loadout-view'],
                  attrs: { 'data-lobby-side-view': 'loadout', hidden: '' },
                  children: [
                    {
                      type: 'section',
                      classes: ['lobby-loadout-panel'],
                      children: [
                        {
                          type: 'div',
                          classes: ['loadout-editor', 'loadout-workspace', 'class-flow-workspace'],
                          attrs: { 'data-loadout-workspace': 'lobby', 'data-view': 'classes' },
                          children: [
                            {
                              type: 'section',
                              classes: ['loadout-classes-view', 'active'],
                              attrs: { 'data-loadout-classes-view': 'lobby' },
                              children: [
                                {
                                  type: 'header',
                                  classes: ['class-browser-head'],
                                  children: [
                                    {
                                      type: 'div',
                                      children: [
                                        { type: 'h3', children: [{ type: '#text', text: 'YOUR CLASSES' }] },
                                      ],
                                    },
                                  ],
                                },
                                {
                                  type: 'div',
                                  classes: ['loadout-class-list'],
                                  attrs: {
                                    'data-loadout-class-strip': 'lobby',
                                    role: 'list',
                                    'aria-label': 'Loadout classes',
                                  },
                                },
                              ],
                            },
                            {
                              type: 'section',
                              classes: ['loadout-class-view'],
                              attrs: { 'data-loadout-class-view': 'lobby', hidden: '', inert: '' },
                              children: [
                                {
                                  type: 'header',
                                  classes: ['loadout-view-nav'],
                                  children: [
                                    {
                                      type: 'button',
                                      classes: ['gunsmith-back'],
                                      attrs: { 'data-loadout-back-classes': 'lobby', type: 'button' },
                                      children: [{ type: '#text', text: '‹ CLASSES' }],
                                    },
                                    {
                                      type: 'div',
                                      children: [
                                        {
                                          type: 'button',
                                          classes: ['class-name-edit'],
                                          attrs: {
                                            'data-loadout-class-name-edit': 'lobby',
                                            'data-loadout-overview-name': 'lobby',
                                            type: 'button',
                                          },
                                          children: [
                                            { type: 'span', children: [{ type: '#text', text: 'CLASS 1' }] },
                                            {
                                              type: 'span',
                                              classes: ['class-name-edit-icon'],
                                              attrs: { 'aria-hidden': 'true' },
                                              children: [{ type: '#text', text: '✎' }],
                                            },
                                          ],
                                        },
                                      ],
                                    },
                                  ],
                                },
                                {
                                  type: 'div',
                                  classes: ['class-detail-grid'],
                                  children: [
                                    {
                                      type: 'button',
                                      classes: ['class-item-card', 'class-item-weapon'],
                                      attrs: { 'data-loadout-edit-item': 'lobby-primary', type: 'button' },
                                      children: [
                                        { type: 'span', children: [{ type: '#text', text: 'PRIMARY' }] },
                                        {
                                          type: 'strong',
                                          attrs: { 'data-loadout-overview-weapon': 'lobby-primary' },
                                          children: [{ type: '#text', text: 'ASSAULT RIFLE' }],
                                        },
                                        {
                                          type: 'small',
                                          attrs: { 'data-loadout-overview-mods': 'lobby-primary', hidden: '' },
                                        },
                                        {
                                          type: 'i',
                                          attrs: { 'aria-hidden': 'true' },
                                          children: [{ type: '#text', text: '›' }],
                                        },
                                      ],
                                    },
                                    {
                                      type: 'button',
                                      classes: ['class-item-card', 'class-item-weapon'],
                                      attrs: { 'data-loadout-edit-item': 'lobby-secondary', type: 'button' },
                                      children: [
                                        { type: 'span', children: [{ type: '#text', text: 'SECONDARY' }] },
                                        {
                                          type: 'strong',
                                          attrs: { 'data-loadout-overview-weapon': 'lobby-secondary' },
                                          children: [{ type: '#text', text: 'GLOCK' }],
                                        },
                                        {
                                          type: 'small',
                                          attrs: {
                                            'data-loadout-overview-mods': 'lobby-secondary',
                                            hidden: '',
                                          },
                                        },
                                        {
                                          type: 'i',
                                          attrs: { 'aria-hidden': 'true' },
                                          children: [{ type: '#text', text: '›' }],
                                        },
                                      ],
                                    },
                                    {
                                      type: 'button',
                                      classes: ['class-item-card', 'class-item-equipment'],
                                      attrs: { 'data-loadout-edit-item': 'lobby-tactical', type: 'button' },
                                      children: [
                                        { type: 'span', children: [{ type: '#text', text: 'TACTICAL' }] },
                                        {
                                          type: 'strong',
                                          attrs: { 'data-loadout-overview-equipment': 'lobby-tactical' },
                                          children: [{ type: '#text', text: 'FLASHBANG' }],
                                        },
                                        {
                                          type: 'i',
                                          attrs: { 'aria-hidden': 'true' },
                                          children: [{ type: '#text', text: '›' }],
                                        },
                                      ],
                                    },
                                    {
                                      type: 'button',
                                      classes: ['class-item-card', 'class-item-equipment'],
                                      attrs: { 'data-loadout-edit-item': 'lobby-lethal', type: 'button' },
                                      children: [
                                        { type: 'span', children: [{ type: '#text', text: 'LETHAL' }] },
                                        {
                                          type: 'strong',
                                          attrs: { 'data-loadout-overview-equipment': 'lobby-lethal' },
                                          children: [{ type: '#text', text: 'SEMTEX' }],
                                        },
                                        {
                                          type: 'i',
                                          attrs: { 'aria-hidden': 'true' },
                                          children: [{ type: '#text', text: '›' }],
                                        },
                                      ],
                                    },
                                  ],
                                },
                              ],
                            },
                            {
                              type: 'section',
                              classes: ['loadout-item-view'],
                              attrs: { 'data-loadout-item-view': 'lobby', hidden: '', inert: '' },
                              children: [
                                {
                                  type: 'header',
                                  classes: ['loadout-view-nav', 'item-view-nav'],
                                  children: [
                                    {
                                      type: 'button',
                                      classes: ['gunsmith-back'],
                                      attrs: { 'data-loadout-back-class': 'lobby', type: 'button' },
                                      children: [{ type: '#text', text: '‹ CLASS' }],
                                    },
                                    {
                                      type: 'div',
                                      children: [
                                        {
                                          type: 'span',
                                          attrs: { 'data-loadout-item-kicker': 'lobby' },
                                          children: [{ type: '#text', text: 'PRIMARY WEAPON' }],
                                        },
                                        {
                                          type: 'h3',
                                          attrs: { 'data-loadout-item-title': 'lobby' },
                                          children: [{ type: '#text', text: 'ASSAULT RIFLE' }],
                                        },
                                      ],
                                    },
                                    {
                                      type: 'button',
                                      classes: ['gunsmith-change-weapon', 'item-view-swap'],
                                      attrs: {
                                        'data-loadout-item-swap': 'lobby',
                                        'data-loadout-weapon-picker-toggle': 'lobby-primary',
                                        type: 'button',
                                      },
                                      children: [{ type: '#text', text: 'CHANGE WEAPON' }],
                                    },
                                  ],
                                },
                                {
                                  type: 'div',
                                  classes: ['loadout-item-pages'],
                                  children: [
                                    {
                                      type: 'section',
                                      classes: ['loadout-weapon-page'],
                                      attrs: {
                                        'data-loadout-weapon-page': 'lobby-primary',
                                        hidden: '',
                                        inert: '',
                                      },
                                      children: [
                                        {
                                          type: 'div',
                                          classes: ['gunsmith-layout'],
                                          children: [
                                            {
                                              type: 'div',
                                              classes: ['gunsmith-weapon-column'],
                                              children: [
                                                {
                                                  type: 'div',
                                                  classes: ['loadout-focus-stage'],
                                                  children: [
                                                    {
                                                      type: 'canvas',
                                                      attrs: {
                                                        'data-loadout-preview': 'lobby-primary',
                                                        'aria-label': 'Primary weapon preview',
                                                      },
                                                    },
                                                    {
                                                      type: 'div',
                                                      classes: ['gunsmith-callout-overlay'],
                                                      attrs: { 'data-gunsmith-callouts': 'lobby-primary' },
                                                    },
                                                    {
                                                      type: 'span',
                                                      classes: ['loadout-preview-hint'],
                                                      children: [
                                                        {
                                                          type: 'span',
                                                          classes: ['loadout-preview-hint-touch'],
                                                          children: [
                                                            {
                                                              type: '#text',
                                                              text: 'DRAG TO ROTATE · TAP A PART',
                                                            },
                                                          ],
                                                        },
                                                        {
                                                          type: 'span',
                                                          classes: ['loadout-preview-hint-controller'],
                                                          children: [
                                                            {
                                                              type: '#text',
                                                              text: 'RIGHT STICK ROTATE · LT ADS · A SELECT',
                                                            },
                                                          ],
                                                        },
                                                      ],
                                                    },
                                                    {
                                                      type: 'button',
                                                      classes: ['gunsmith-ads-preview'],
                                                      attrs: {
                                                        'data-loadout-ads-preview': 'lobby-primary',
                                                        type: 'button',
                                                        'aria-label': 'Hold to preview aim down sights',
                                                      },
                                                      children: [{ type: '#text', text: 'ADS' }],
                                                    },
                                                  ],
                                                },
                                                {
                                                  type: 'div',
                                                  classes: ['loadout-stat-row'],
                                                  attrs: { 'data-loadout-stats': 'lobby-primary' },
                                                },
                                              ],
                                            },
                                            {
                                              type: 'aside',
                                              classes: ['gunsmith-inspector'],
                                              children: [
                                                {
                                                  type: 'div',
                                                  classes: ['gunsmith-weapon-picker'],
                                                  attrs: {
                                                    'data-gunsmith-weapon-picker': 'lobby-primary',
                                                    hidden: '',
                                                  },
                                                  children: [
                                                    {
                                                      type: 'header',
                                                      children: [
                                                        {
                                                          type: 'strong',
                                                          children: [{ type: '#text', text: 'PRIMARY WEAPON' }],
                                                        },
                                                      ],
                                                    },
                                                    {
                                                      type: 'div',
                                                      classes: ['loadout-choice-grid', 'primary-grid'],
                                                      attrs: { 'data-loadout-grid': 'lobby-primary' },
                                                    },
                                                  ],
                                                },
                                                {
                                                  type: 'div',
                                                  classes: ['attachment-editor'],
                                                  attrs: { 'data-attachment-editor': 'lobby-primary' },
                                                },
                                              ],
                                            },
                                          ],
                                        },
                                      ],
                                    },
                                    {
                                      type: 'section',
                                      classes: ['loadout-weapon-page'],
                                      attrs: {
                                        'data-loadout-weapon-page': 'lobby-secondary',
                                        hidden: '',
                                        inert: '',
                                      },
                                      children: [
                                        {
                                          type: 'div',
                                          classes: ['gunsmith-layout'],
                                          children: [
                                            {
                                              type: 'div',
                                              classes: ['gunsmith-weapon-column'],
                                              children: [
                                                {
                                                  type: 'div',
                                                  classes: ['loadout-focus-stage'],
                                                  children: [
                                                    {
                                                      type: 'canvas',
                                                      attrs: {
                                                        'data-loadout-preview': 'lobby-secondary',
                                                        'aria-label': 'Secondary weapon preview',
                                                      },
                                                    },
                                                    {
                                                      type: 'div',
                                                      classes: ['gunsmith-callout-overlay'],
                                                      attrs: { 'data-gunsmith-callouts': 'lobby-secondary' },
                                                    },
                                                    {
                                                      type: 'span',
                                                      classes: ['loadout-preview-hint'],
                                                      children: [
                                                        {
                                                          type: 'span',
                                                          classes: ['loadout-preview-hint-touch'],
                                                          children: [
                                                            {
                                                              type: '#text',
                                                              text: 'DRAG TO ROTATE · TAP A PART',
                                                            },
                                                          ],
                                                        },
                                                        {
                                                          type: 'span',
                                                          classes: ['loadout-preview-hint-controller'],
                                                          children: [
                                                            {
                                                              type: '#text',
                                                              text: 'RIGHT STICK ROTATE · LT ADS · A SELECT',
                                                            },
                                                          ],
                                                        },
                                                      ],
                                                    },
                                                    {
                                                      type: 'button',
                                                      classes: ['gunsmith-ads-preview'],
                                                      attrs: {
                                                        'data-loadout-ads-preview': 'lobby-secondary',
                                                        type: 'button',
                                                        'aria-label': 'Hold to preview aim down sights',
                                                      },
                                                      children: [{ type: '#text', text: 'ADS' }],
                                                    },
                                                  ],
                                                },
                                                {
                                                  type: 'div',
                                                  classes: ['loadout-stat-row'],
                                                  attrs: { 'data-loadout-stats': 'lobby-secondary' },
                                                },
                                              ],
                                            },
                                            {
                                              type: 'aside',
                                              classes: ['gunsmith-inspector'],
                                              children: [
                                                {
                                                  type: 'div',
                                                  classes: ['gunsmith-weapon-picker'],
                                                  attrs: {
                                                    'data-gunsmith-weapon-picker': 'lobby-secondary',
                                                    hidden: '',
                                                  },
                                                  children: [
                                                    {
                                                      type: 'header',
                                                      children: [
                                                        {
                                                          type: 'strong',
                                                          children: [
                                                            { type: '#text', text: 'SECONDARY WEAPON' },
                                                          ],
                                                        },
                                                      ],
                                                    },
                                                    {
                                                      type: 'div',
                                                      classes: ['loadout-choice-grid', 'secondary-grid'],
                                                      attrs: { 'data-loadout-grid': 'lobby-secondary' },
                                                    },
                                                  ],
                                                },
                                                {
                                                  type: 'div',
                                                  classes: ['attachment-editor'],
                                                  attrs: { 'data-attachment-editor': 'lobby-secondary' },
                                                },
                                              ],
                                            },
                                          ],
                                        },
                                      ],
                                    },
                                    {
                                      type: 'section',
                                      classes: ['loadout-equipment-page'],
                                      attrs: {
                                        'data-loadout-equipment-page': 'lobby-tactical',
                                        hidden: '',
                                        inert: '',
                                      },
                                      children: [
                                        {
                                          type: 'div',
                                          classes: ['equipment-editor-card'],
                                          children: [
                                            {
                                              type: 'header',
                                              children: [
                                                {
                                                  type: 'span',
                                                  children: [{ type: '#text', text: 'TACTICAL' }],
                                                },
                                              ],
                                            },
                                            {
                                              type: 'div',
                                              classes: [
                                                'loadout-choice-grid',
                                                'utility-grid',
                                                'equipment-choice-grid',
                                              ],
                                              attrs: { 'data-loadout-grid': 'lobby-tactical' },
                                            },
                                          ],
                                        },
                                      ],
                                    },
                                    {
                                      type: 'section',
                                      classes: ['loadout-equipment-page'],
                                      attrs: {
                                        'data-loadout-equipment-page': 'lobby-lethal',
                                        hidden: '',
                                        inert: '',
                                      },
                                      children: [
                                        {
                                          type: 'div',
                                          classes: ['equipment-editor-card'],
                                          children: [
                                            {
                                              type: 'header',
                                              children: [
                                                { type: 'span', children: [{ type: '#text', text: 'LETHAL' }] },
                                              ],
                                            },
                                            {
                                              type: 'div',
                                              classes: [
                                                'loadout-choice-grid',
                                                'utility-grid',
                                                'equipment-choice-grid',
                                              ],
                                              attrs: { 'data-loadout-grid': 'lobby-lethal' },
                                            },
                                          ],
                                        },
                                      ],
                                    },
                                  ],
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
                  type: 'div',
                  classes: ['lobby-side-view', 'lobby-killstreak-view'],
                  attrs: { 'data-lobby-side-view': 'killstreaks', hidden: '' },
                  children: [
                    {
                      type: 'section',
                      classes: ['killstreak-setup-panel'],
                      children: [
                        {
                          type: 'header',
                          classes: ['killstreak-setup-head'],
                          children: [
                            { type: 'strong', children: [{ type: '#text', text: 'SELECT 3 KILLSTREAKS' }] },
                            {
                              type: 'span',
                              id: 'lobbyKillstreakCount',
                              children: [{ type: '#text', text: '3 / 3 EQUIPPED' }],
                            },
                          ],
                        },
                        {
                          type: 'div',
                          id: 'lobbyKillstreakEquipped',
                          classes: ['killstreak-equipped-strip'],
                          attrs: { 'aria-label': 'Equipped killstreaks' },
                        },
                        {
                          type: 'div',
                          id: 'lobbyKillstreakChoices',
                          classes: ['killstreak-choice-grid'],
                          attrs: { 'aria-label': 'Available killstreaks' },
                        },
                      ],
                    },
                  ],
                },
                {
                  type: 'div',
                  classes: ['lobby-side-view', 'lobby-cheats-view'],
                  attrs: { 'data-lobby-side-view': 'cheats', hidden: '' },
                  children: [
                    {
                      type: 'section',
                      classes: ['lobby-cheats-panel'],
                      children: [
                        {
                          type: 'div',
                          classes: ['lobby-cheats-toolbar'],
                          children: [
                            {
                              type: 'div',
                              classes: ['lobby-cheat-tabs'],
                              attrs: { 'aria-label': 'Host option categories', role: 'tablist' },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['lobby-cheat-tab', 'active'],
                                  attrs: {
                                    'aria-selected': 'true',
                                    'data-lobby-cheat-tab': 'gameplay',
                                    role: 'tab',
                                    type: 'button',
                                  },
                                  children: [{ type: '#text', text: 'GAMEPLAY' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['lobby-cheat-tab'],
                                  attrs: {
                                    'aria-selected': 'false',
                                    'data-lobby-cheat-tab': 'weapons',
                                    role: 'tab',
                                    type: 'button',
                                  },
                                  children: [{ type: '#text', text: 'WEAPONS' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'div',
                          classes: ['lobby-cheat-pages'],
                          children: [
                            {
                              type: 'div',
                              classes: ['lobby-cheat-page', 'lobby-gameplay-view', 'active'],
                              attrs: { 'data-lobby-cheat-page': 'gameplay' },
                              children: [
                                {
                                  type: 'section',
                                  classes: ['lobby-tuning-panel'],
                                  children: [
                                    {
                                      type: 'div',
                                      classes: ['lobby-god-control'],
                                      children: [
                                        {
                                          type: 'div',
                                          classes: ['semantic-title'],
                                          children: [
                                            { type: 'strong', children: [{ type: '#text', text: 'GOD MODE' }] },
                                          ],
                                        },
                                        {
                                          type: 'button',
                                          id: 'lobbyGodModeToggle',
                                          classes: ['switch-toggle'],
                                          attrs: {
                                            'aria-checked': 'false',
                                            'aria-label': 'God Mode',
                                            role: 'switch',
                                            type: 'button',
                                          },
                                          children: [{ type: 'span' }],
                                        },
                                      ],
                                    },
                                    {
                                      type: 'div',
                                      id: 'lobbyGameplayHostMount',
                                      classes: ['lobby-host-control-mount', 'lobby-gameplay-mount'],
                                    },
                                  ],
                                },
                              ],
                            },
                            {
                              type: 'div',
                              classes: ['lobby-cheat-page', 'lobby-weapons-view'],
                              attrs: { 'data-lobby-cheat-page': 'weapons', hidden: '', inert: '' },
                              children: [
                                {
                                  type: 'section',
                                  classes: ['lobby-weapons-panel'],
                                  children: [
                                    {
                                      type: 'div',
                                      id: 'lobbyWeaponsHostMount',
                                      classes: ['lobby-host-control-mount', 'lobby-weapons-mount'],
                                    },
                                  ],
                                },
                              ],
                            },
                          ],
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
          classes: ['lobby-footer'],
          children: [
            { type: 'div', classes: ['lobby-footer-copy'], children: [{ type: 'strong', id: 'lobbyStatus' }] },
            {
              type: 'div',
              classes: ['controller-menu-hint', 'lobby-controller-hint'],
              children: [{ type: '#text', text: 'D-PAD/STICK MOVE · LB/RB TABS · A SELECT · B LEAVE' }],
            },
            {
              type: 'div',
              classes: ['lobby-footer-actions'],
              children: [
                {
                  type: 'button',
                  id: 'lobbyStartBtn',
                  classes: ['primary', 'lobby-start', 'hide'],
                  children: [
                    {
                      type: 'svg',
                      classes: ['ui-icon'],
                      children: [{ type: 'use', attrs: { href: '#i-play' } }],
                    },
                    { type: 'span', children: [{ type: '#text', text: 'START MATCH' }] },
                  ],
                },
              ],
            },
            {
              type: 'button',
              id: 'nativeManageBotsBtn',
              classes: ['secondary-btn'],
              attrs: { type: 'button' },
              text: 'Manage bots',
            },
            {
              type: 'button',
              id: 'nativeChangeTeamBtn',
              classes: ['secondary-btn'],
              attrs: { type: 'button' },
              text: 'Change team',
            },
            {
              type: 'button',
              id: 'nativeLoadoutEditBtn',
              classes: ['secondary-btn'],
              attrs: { type: 'button' },
              text: 'Edit loadout',
            },
          ],
        },
        {
          type: 'nav',
          id: 'nativeLoadoutTabs',
          classes: ['native-loadout-tabs'],
          attrs: { role: 'tablist', 'aria-label': 'Loadout categories' },
          children: [
            {
              type: 'button',
              id: 'nativeClassesTab',
              classes: ['native-loadout-tab', 'active'],
              attrs: { type: 'button', 'data-native-loadout-tab': 'classes', role: 'tab' },
              text: 'Classes',
            },
            {
              type: 'button',
              classes: ['lobby-side-tab'],
              attrs: {
                'aria-selected': 'false',
                'data-lobby-side-tab': 'killstreaks',
                role: 'tab',
                type: 'button',
              },
              id: 'nativeKillstreakTab',
              text: 'Killstreaks',
            },
          ],
        },
        {
          type: 'button',
          id: 'nativeLobbyBackBtn',
          classes: ['secondary-btn'],
          attrs: { type: 'button' },
          text: '‹ Play',
        },
        {
          type: 'button',
          id: 'nativeEditMatchBtn',
          classes: ['secondary-btn'],
          attrs: { type: 'button' },
          text: 'Edit match',
        },
        {
          type: 'button',
          id: 'nativeChangeMapBtn',
          classes: ['secondary-btn'],
          attrs: { type: 'button' },
          text: 'Change map',
        },
        {
          type: 'button',
          id: 'nativeLobbyLoadoutTab',
          classes: ['native-global-tab'],
          attrs: { type: 'button' },
          text: 'Loadout',
        },
        {
          type: 'button',
          id: 'nativeLobbyBuilderTab',
          classes: ['native-global-tab'],
          attrs: { type: 'button' },
          text: 'Builder',
        },
      ],
    },
  ],
};
