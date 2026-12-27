import { MAX_MATCH_BOTS } from '../game-config.js?v=4.14.107';
export default {
  type: 'section',
  id: 'adminPanel',
  classes: ['modal-screen', 'hide'],
  attrs: { 'aria-label': 'Match control' },
  children: [
    {
      type: 'div',
      classes: ['modal-shell', 'admin-shell'],
      attrs: { 'data-page': 'gameplay' },
      children: [
        {
          type: 'header',
          classes: ['modal-head'],
          children: [
            {
              type: 'div',
              children: [{ type: 'h2', id: 'adminTitle', children: [{ type: '#text', text: 'Host Options' }] }],
            },
          ],
        },
        {
          type: 'div',
          classes: ['admin-tabs'],
          attrs: { 'data-controller-primary-tabs': 'true', role: 'tablist' },
          children: [
            {
              type: 'button',
              classes: ['admin-tab', 'active'],
              attrs: { 'data-admin-tab': 'gameplay', role: 'tab' },
              children: [{ type: '#text', text: 'GAMEPLAY' }],
            },
            {
              type: 'button',
              classes: ['admin-tab'],
              attrs: { 'data-admin-tab': 'advanced', role: 'tab' },
              children: [{ type: '#text', text: 'WEAPONS' }],
            },
            {
              type: 'button',
              classes: ['admin-tab'],
              attrs: { 'data-admin-tab': 'players', role: 'tab' },
              children: [{ type: '#text', text: 'PLAYERS' }],
            },
          ],
        },
        {
          type: 'div',
          classes: ['controller-menu-hint'],
          children: [{ type: '#text', text: 'LB/RB TABS · D-PAD MOVE · A SELECT / EDIT · B BACK' }],
        },
        { type: 'span', id: 'adminGameplayHome', attrs: { hidden: '' } },
        {
          type: 'div',
          id: 'adminGameplay',
          classes: ['admin-page'],
          attrs: { 'data-admin-page': 'gameplay' },
          children: [
            {
              type: 'div',
              classes: ['settings-grid'],
              children: [
                {
                  type: 'label',
                  classes: ['setting'],
                  children: [
                    { type: 'span', children: [{ type: '#text', text: 'Run speed' }] },
                    {
                      type: 'div',
                      id: 'setRunSpeed',
                      classes: ['game-control', 'game-stepper'],
                      attrs: {
                        'data-game-control': 'stepper',
                        'data-max': '16',
                        'data-min': '3',
                        'data-step': '0.1',
                        'data-value': '3',
                        role: 'spinbutton',
                        tabindex: '0',
                      },
                      children: [
                        {
                          type: 'button',
                          classes: ['game-control-arrow'],
                          attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                          children: [{ type: '#text', text: '−' }],
                        },
                        {
                          type: 'span',
                          classes: ['game-control-value'],
                          attrs: { 'data-control-value': '' },
                          children: [{ type: '#text', text: '3' }],
                        },
                        {
                          type: 'button',
                          classes: ['game-control-arrow'],
                          attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                          children: [{ type: '#text', text: '+' }],
                        },
                      ],
                    },
                  ],
                },
                {
                  type: 'label',
                  classes: ['setting'],
                  children: [
                    { type: 'span', children: [{ type: '#text', text: 'ADS walk speed' }] },
                    {
                      type: 'div',
                      id: 'setWalkSpeed',
                      classes: ['game-control', 'game-stepper'],
                      attrs: {
                        'data-game-control': 'stepper',
                        'data-max': '9',
                        'data-min': '1.5',
                        'data-step': '0.1',
                        'data-value': '1.5',
                        role: 'spinbutton',
                        tabindex: '0',
                      },
                      children: [
                        {
                          type: 'button',
                          classes: ['game-control-arrow'],
                          attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                          children: [{ type: '#text', text: '−' }],
                        },
                        {
                          type: 'span',
                          classes: ['game-control-value'],
                          attrs: { 'data-control-value': '' },
                          children: [{ type: '#text', text: '1.5' }],
                        },
                        {
                          type: 'button',
                          classes: ['game-control-arrow'],
                          attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                          children: [{ type: '#text', text: '+' }],
                        },
                      ],
                    },
                  ],
                },
                {
                  type: 'label',
                  classes: ['setting'],
                  children: [
                    { type: 'span', children: [{ type: '#text', text: 'Jump height' }] },
                    {
                      type: 'div',
                      id: 'setJumpHeight',
                      classes: ['game-control', 'game-stepper'],
                      attrs: {
                        'data-game-control': 'stepper',
                        'data-max': '5',
                        'data-min': '0.4',
                        'data-step': '0.1',
                        'data-value': '0.4',
                        role: 'spinbutton',
                        tabindex: '0',
                      },
                      children: [
                        {
                          type: 'button',
                          classes: ['game-control-arrow'],
                          attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                          children: [{ type: '#text', text: '−' }],
                        },
                        {
                          type: 'span',
                          classes: ['game-control-value'],
                          attrs: { 'data-control-value': '' },
                          children: [{ type: '#text', text: '0.4' }],
                        },
                        {
                          type: 'button',
                          classes: ['game-control-arrow'],
                          attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                          children: [{ type: '#text', text: '+' }],
                        },
                      ],
                    },
                  ],
                },
                {
                  type: 'label',
                  classes: ['setting'],
                  children: [
                    { type: 'span', children: [{ type: '#text', text: 'Gravity' }] },
                    {
                      type: 'div',
                      id: 'setGravity',
                      classes: ['game-control', 'game-stepper'],
                      attrs: {
                        'data-game-control': 'stepper',
                        'data-max': '40',
                        'data-min': '8',
                        'data-step': '1',
                        'data-value': '8',
                        role: 'spinbutton',
                        tabindex: '0',
                      },
                      children: [
                        {
                          type: 'button',
                          classes: ['game-control-arrow'],
                          attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                          children: [{ type: '#text', text: '−' }],
                        },
                        {
                          type: 'span',
                          classes: ['game-control-value'],
                          attrs: { 'data-control-value': '' },
                          children: [{ type: '#text', text: '8' }],
                        },
                        {
                          type: 'button',
                          classes: ['game-control-arrow'],
                          attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                          children: [{ type: '#text', text: '+' }],
                        },
                      ],
                    },
                  ],
                },
                {
                  type: 'label',
                  classes: ['setting'],
                  children: [
                    { type: 'span', children: [{ type: '#text', text: 'Health regen delay (s)' }] },
                    {
                      type: 'div',
                      id: 'setRegenDelay',
                      classes: ['game-control', 'game-stepper'],
                      attrs: {
                        'data-game-control': 'stepper',
                        'data-max': '15',
                        'data-min': '0',
                        'data-step': '0.5',
                        'data-value': '0',
                        role: 'spinbutton',
                        tabindex: '0',
                      },
                      children: [
                        {
                          type: 'button',
                          classes: ['game-control-arrow'],
                          attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                          children: [{ type: '#text', text: '−' }],
                        },
                        {
                          type: 'span',
                          classes: ['game-control-value'],
                          attrs: { 'data-control-value': '' },
                          children: [{ type: '#text', text: '0' }],
                        },
                        {
                          type: 'button',
                          classes: ['game-control-arrow'],
                          attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                          children: [{ type: '#text', text: '+' }],
                        },
                      ],
                    },
                  ],
                },
                {
                  type: 'label',
                  classes: ['setting'],
                  children: [
                    { type: 'span', children: [{ type: '#text', text: 'Health regen / second' }] },
                    {
                      type: 'div',
                      id: 'setRegenRate',
                      classes: ['game-control', 'game-stepper'],
                      attrs: {
                        'data-game-control': 'stepper',
                        'data-max': '100',
                        'data-min': '0',
                        'data-step': '1',
                        'data-value': '0',
                        role: 'spinbutton',
                        tabindex: '0',
                      },
                      children: [
                        {
                          type: 'button',
                          classes: ['game-control-arrow'],
                          attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                          children: [{ type: '#text', text: '−' }],
                        },
                        {
                          type: 'span',
                          classes: ['game-control-value'],
                          attrs: { 'data-control-value': '' },
                          children: [{ type: '#text', text: '0' }],
                        },
                        {
                          type: 'button',
                          classes: ['game-control-arrow'],
                          attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                          children: [{ type: '#text', text: '+' }],
                        },
                      ],
                    },
                  ],
                },
                {
                  type: 'label',
                  classes: ['setting'],
                  children: [
                    { type: 'span', children: [{ type: '#text', text: 'Respawn delay (s)' }] },
                    {
                      type: 'div',
                      id: 'setRespawnDelay',
                      classes: ['game-control', 'game-stepper'],
                      attrs: {
                        'data-game-control': 'stepper',
                        'data-max': '10',
                        'data-min': '1',
                        'data-step': '0.1',
                        'data-value': '1',
                        role: 'spinbutton',
                        tabindex: '0',
                      },
                      children: [
                        {
                          type: 'button',
                          classes: ['game-control-arrow'],
                          attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                          children: [{ type: '#text', text: '−' }],
                        },
                        {
                          type: 'span',
                          classes: ['game-control-value'],
                          attrs: { 'data-control-value': '' },
                          children: [{ type: '#text', text: '1' }],
                        },
                        {
                          type: 'button',
                          classes: ['game-control-arrow'],
                          attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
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
        { type: 'span', id: 'adminAdvancedHome', attrs: { hidden: '' } },
        {
          type: 'div',
          id: 'adminAdvanced',
          classes: ['admin-page', 'hide'],
          attrs: { 'data-admin-page': 'advanced' },
          children: [
            {
              type: 'div',
              classes: ['admin-weapon-toolbar'],
              children: [
                {
                  type: 'div',
                  classes: ['admin-weapon-toolbar-copy'],
                  children: [{ type: 'span', children: [{ type: '#text', text: 'WEAPON' }] }],
                },
                { type: 'span', id: 'adminWeaponSelect', attrs: { hidden: '', 'data-value': 'assault' } },
                {
                  type: 'div',
                  id: 'adminWeaponGrid',
                  classes: ['admin-weapon-grid'],
                  attrs: { role: 'tablist', 'aria-label': 'Weapon tuning selection' },
                },
              ],
            },
            {
              type: 'div',
              classes: ['weapon-settings-grid'],
              children: [
                {
                  type: 'section',
                  classes: ['weapon-settings-card'],
                  attrs: { 'data-admin-weapon-editor': 'pistol', hidden: '' },
                  children: [
                    { type: 'strong', children: [{ type: '#text', text: 'GLOCK' }] },
                    {
                      type: 'div',
                      classes: ['weapon-fields'],
                      children: [
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Damage' },
                            {
                              type: 'div',
                              id: 'setPistolDamage',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '400',
                                'data-min': '1',
                                'data-step': '1',
                                'data-value': '1',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '1' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Projectile velocity' },
                            {
                              type: 'div',
                              id: 'setPistolSpeed',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '800',
                                'data-min': '10',
                                'data-step': '1',
                                'data-value': '10',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '10' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Reload time (s)' },
                            {
                              type: 'div',
                              id: 'setPistolReload',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '5',
                                'data-min': '0.1',
                                'data-step': '0.05',
                                'data-value': '0.1',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '0.1' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Rate (RPM)' },
                            {
                              type: 'div',
                              id: 'setPistolCooldown',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '1200',
                                'data-min': '24',
                                'data-step': '5',
                                'data-value': '24',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '24' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Recoil (%)' },
                            {
                              type: 'div',
                              id: 'setPistolRecoil',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '300',
                                'data-min': '0',
                                'data-step': '5',
                                'data-value': '100',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '100' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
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
                {
                  type: 'section',
                  classes: ['weapon-settings-card'],
                  attrs: { 'data-admin-weapon-editor': 'akimbo1887', hidden: '' },
                  children: [
                    { type: 'strong', children: [{ type: '#text', text: 'MODEL 1887 AKIMBO' }] },
                    {
                      type: 'div',
                      classes: ['weapon-fields'],
                      children: [
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Damage' },
                            {
                              type: 'div',
                              id: 'setAkimbo1887Damage',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '400',
                                'data-min': '1',
                                'data-step': '1',
                                'data-value': '1',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '1' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Projectile velocity' },
                            {
                              type: 'div',
                              id: 'setAkimbo1887Speed',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '800',
                                'data-min': '10',
                                'data-step': '1',
                                'data-value': '10',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '10' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Reload time (s)' },
                            {
                              type: 'div',
                              id: 'setAkimbo1887Reload',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '5',
                                'data-min': '0.1',
                                'data-step': '0.05',
                                'data-value': '0.1',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '0.1' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Rate (RPM)' },
                            {
                              type: 'div',
                              id: 'setAkimbo1887Cooldown',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '1200',
                                'data-min': '24',
                                'data-step': '5',
                                'data-value': '24',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '24' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Recoil (%)' },
                            {
                              type: 'div',
                              id: 'setAkimbo1887Recoil',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '300',
                                'data-min': '0',
                                'data-step': '5',
                                'data-value': '100',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '100' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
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
                {
                  type: 'section',
                  classes: ['weapon-settings-card', 'assault'],
                  attrs: { 'data-admin-weapon-editor': 'assault' },
                  children: [
                    { type: 'strong', children: [{ type: '#text', text: 'ASSAULT RIFLE' }] },
                    {
                      type: 'div',
                      classes: ['weapon-fields'],
                      children: [
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Damage' },
                            {
                              type: 'div',
                              id: 'setAssaultDamage',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '400',
                                'data-min': '1',
                                'data-step': '1',
                                'data-value': '1',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '1' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Projectile velocity' },
                            {
                              type: 'div',
                              id: 'setAssaultSpeed',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '800',
                                'data-min': '10',
                                'data-step': '1',
                                'data-value': '10',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '10' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Reload time (s)' },
                            {
                              type: 'div',
                              id: 'setAssaultReload',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '5',
                                'data-min': '0.1',
                                'data-step': '0.05',
                                'data-value': '0.1',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '0.1' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Rate (RPM)' },
                            {
                              type: 'div',
                              id: 'setAssaultCooldown',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '1200',
                                'data-min': '24',
                                'data-step': '5',
                                'data-value': '24',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '24' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Recoil (%)' },
                            {
                              type: 'div',
                              id: 'setAssaultRecoil',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '300',
                                'data-min': '0',
                                'data-step': '5',
                                'data-value': '100',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '100' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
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
                {
                  type: 'section',
                  classes: ['weapon-settings-card', 'machineGun'],
                  attrs: { 'data-admin-weapon-editor': 'machineGun', hidden: '', inert: '' },
                  children: [
                    { type: 'strong', children: [{ type: '#text', text: 'MACHINE GUN' }] },
                    {
                      type: 'div',
                      classes: ['weapon-fields'],
                      children: [
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Damage' },
                            {
                              type: 'div',
                              id: 'setMachineGunDamage',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '400',
                                'data-min': '1',
                                'data-step': '1',
                                'data-value': '1',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '1' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Projectile velocity' },
                            {
                              type: 'div',
                              id: 'setMachineGunSpeed',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '800',
                                'data-min': '10',
                                'data-step': '1',
                                'data-value': '10',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '10' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Reload time (s)' },
                            {
                              type: 'div',
                              id: 'setMachineGunReload',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '5',
                                'data-min': '0.1',
                                'data-step': '0.05',
                                'data-value': '0.1',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '0.1' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Rate (RPM)' },
                            {
                              type: 'div',
                              id: 'setMachineGunCooldown',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '1200',
                                'data-min': '24',
                                'data-step': '5',
                                'data-value': '24',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '24' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Recoil (%)' },
                            {
                              type: 'div',
                              id: 'setMachineGunRecoil',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '300',
                                'data-min': '0',
                                'data-step': '5',
                                'data-value': '100',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '100' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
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
                {
                  type: 'section',
                  classes: ['weapon-settings-card'],
                  attrs: { 'data-admin-weapon-editor': 'ump', hidden: '' },
                  children: [
                    { type: 'strong', children: [{ type: '#text', text: 'UMP' }] },
                    {
                      type: 'div',
                      classes: ['weapon-fields'],
                      children: [
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Damage' },
                            {
                              type: 'div',
                              id: 'setUmpDamage',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '400',
                                'data-min': '1',
                                'data-step': '1',
                                'data-value': '1',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '1' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Projectile velocity' },
                            {
                              type: 'div',
                              id: 'setUmpSpeed',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '800',
                                'data-min': '10',
                                'data-step': '1',
                                'data-value': '10',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '10' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Reload time (s)' },
                            {
                              type: 'div',
                              id: 'setUmpReload',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '5',
                                'data-min': '0.1',
                                'data-step': '0.05',
                                'data-value': '0.1',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '0.1' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Rate (RPM)' },
                            {
                              type: 'div',
                              id: 'setUmpCooldown',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '1200',
                                'data-min': '24',
                                'data-step': '5',
                                'data-value': '24',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '24' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Recoil (%)' },
                            {
                              type: 'div',
                              id: 'setUmpRecoil',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '300',
                                'data-min': '0',
                                'data-step': '5',
                                'data-value': '100',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '100' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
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
                {
                  type: 'section',
                  classes: ['weapon-settings-card'],
                  attrs: { 'data-admin-weapon-editor': 'shotgun', hidden: '' },
                  children: [
                    { type: 'strong', children: [{ type: '#text', text: 'PUMP SHOTGUN' }] },
                    {
                      type: 'div',
                      classes: ['weapon-fields'],
                      children: [
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Pellet damage' },
                            {
                              type: 'div',
                              id: 'setShotgunDamage',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '100',
                                'data-min': '1',
                                'data-step': '1',
                                'data-value': '1',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '1' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Projectile velocity' },
                            {
                              type: 'div',
                              id: 'setShotgunSpeed',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '800',
                                'data-min': '10',
                                'data-step': '1',
                                'data-value': '10',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '10' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Reload time (s)' },
                            {
                              type: 'div',
                              id: 'setShotgunReload',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '5',
                                'data-min': '0.1',
                                'data-step': '0.05',
                                'data-value': '0.1',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '0.1' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Rate (RPM)' },
                            {
                              type: 'div',
                              id: 'setShotgunCooldown',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '600',
                                'data-min': '24',
                                'data-step': '5',
                                'data-value': '24',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '24' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Recoil (%)' },
                            {
                              type: 'div',
                              id: 'setShotgunRecoil',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '300',
                                'data-min': '0',
                                'data-step': '5',
                                'data-value': '100',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '100' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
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
                {
                  type: 'section',
                  classes: ['weapon-settings-card'],
                  attrs: { 'data-admin-weapon-editor': 'semiShotgun', hidden: '' },
                  children: [
                    { type: 'strong', children: [{ type: '#text', text: 'SEMI-AUTO SHOTGUN' }] },
                    {
                      type: 'div',
                      classes: ['weapon-fields'],
                      children: [
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Pellet damage' },
                            {
                              type: 'div',
                              id: 'setSemiShotgunDamage',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '100',
                                'data-min': '1',
                                'data-step': '1',
                                'data-value': '1',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '1' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Projectile velocity' },
                            {
                              type: 'div',
                              id: 'setSemiShotgunSpeed',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '800',
                                'data-min': '10',
                                'data-step': '1',
                                'data-value': '10',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '10' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Reload time (s)' },
                            {
                              type: 'div',
                              id: 'setSemiShotgunReload',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '5',
                                'data-min': '0.1',
                                'data-step': '0.05',
                                'data-value': '0.1',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '0.1' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Rate (RPM)' },
                            {
                              type: 'div',
                              id: 'setSemiShotgunCooldown',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '900',
                                'data-min': '24',
                                'data-step': '5',
                                'data-value': '24',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '24' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Recoil (%)' },
                            {
                              type: 'div',
                              id: 'setSemiShotgunRecoil',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '300',
                                'data-min': '0',
                                'data-step': '5',
                                'data-value': '100',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '100' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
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
                {
                  type: 'section',
                  classes: ['weapon-settings-card', 'battleRifle'],
                  attrs: { 'data-admin-weapon-editor': 'battleRifle', hidden: '' },
                  children: [
                    { type: 'strong', children: [{ type: '#text', text: 'BATTLE RIFLE' }] },
                    {
                      type: 'div',
                      classes: ['weapon-fields'],
                      children: [
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Damage' },
                            {
                              type: 'div',
                              id: 'setBattleRifleDamage',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '400',
                                'data-min': '1',
                                'data-step': '1',
                                'data-value': '1',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '1' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Projectile velocity' },
                            {
                              type: 'div',
                              id: 'setBattleRifleSpeed',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '800',
                                'data-min': '10',
                                'data-step': '1',
                                'data-value': '10',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '10' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Reload time (s)' },
                            {
                              type: 'div',
                              id: 'setBattleRifleReload',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '5',
                                'data-min': '0.1',
                                'data-step': '0.05',
                                'data-value': '0.1',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '0.1' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Rate (RPM)' },
                            {
                              type: 'div',
                              id: 'setBattleRifleCooldown',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '1200',
                                'data-min': '24',
                                'data-step': '5',
                                'data-value': '24',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '24' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Recoil (%)' },
                            {
                              type: 'div',
                              id: 'setBattleRifleRecoil',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '300',
                                'data-min': '0',
                                'data-step': '5',
                                'data-value': '100',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '100' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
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
                {
                  type: 'section',
                  classes: ['weapon-settings-card', 'sniper'],
                  attrs: { 'data-admin-weapon-editor': 'sniper', hidden: '' },
                  children: [
                    { type: 'strong', children: [{ type: '#text', text: 'SNIPER' }] },
                    {
                      type: 'div',
                      classes: ['weapon-fields'],
                      children: [
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Damage' },
                            {
                              type: 'div',
                              id: 'setSniperDamage',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '400',
                                'data-min': '1',
                                'data-step': '1',
                                'data-value': '1',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '1' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Projectile velocity' },
                            {
                              type: 'div',
                              id: 'setSniperSpeed',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '800',
                                'data-min': '10',
                                'data-step': '1',
                                'data-value': '10',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '10' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Reload time (s)' },
                            {
                              type: 'div',
                              id: 'setSniperReload',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '5',
                                'data-min': '0.1',
                                'data-step': '0.05',
                                'data-value': '0.1',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '0.1' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Rate (RPM)' },
                            {
                              type: 'div',
                              id: 'setSniperCooldown',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '1200',
                                'data-min': '24',
                                'data-step': '5',
                                'data-value': '24',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '24' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Recoil (%)' },
                            {
                              type: 'div',
                              id: 'setSniperRecoil',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '300',
                                'data-min': '0',
                                'data-step': '5',
                                'data-value': '100',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '100' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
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
                {
                  type: 'section',
                  classes: ['weapon-settings-card'],
                  attrs: { 'data-admin-weapon-editor': 'grenadeLauncher', hidden: '' },
                  children: [
                    { type: 'strong', children: [{ type: '#text', text: 'GRENADE LAUNCHER' }] },
                    {
                      type: 'div',
                      classes: ['weapon-fields'],
                      children: [
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Direct damage' },
                            {
                              type: 'div',
                              id: 'setGrenadeLauncherDamage',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '400',
                                'data-min': '1',
                                'data-step': '1',
                                'data-value': '1',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '1' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Projectile velocity' },
                            {
                              type: 'div',
                              id: 'setGrenadeLauncherSpeed',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '800',
                                'data-min': '10',
                                'data-step': '1',
                                'data-value': '10',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '10' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Reload time (s)' },
                            {
                              type: 'div',
                              id: 'setGrenadeLauncherReload',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '5',
                                'data-min': '0.1',
                                'data-step': '0.05',
                                'data-value': '0.1',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '0.1' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Rate (RPM)' },
                            {
                              type: 'div',
                              id: 'setGrenadeLauncherCooldown',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '600',
                                'data-min': '24',
                                'data-step': '5',
                                'data-value': '24',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '24' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Recoil (%)' },
                            {
                              type: 'div',
                              id: 'setGrenadeLauncherRecoil',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '300',
                                'data-min': '0',
                                'data-step': '5',
                                'data-value': '100',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '100' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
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
                {
                  type: 'section',
                  classes: ['weapon-settings-card'],
                  attrs: { 'data-admin-weapon-editor': 'rpg', hidden: '' },
                  children: [
                    { type: 'strong', children: [{ type: '#text', text: 'RPG' }] },
                    {
                      type: 'div',
                      classes: ['weapon-fields'],
                      children: [
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Direct damage' },
                            {
                              type: 'div',
                              id: 'setRpgDamage',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '400',
                                'data-min': '1',
                                'data-step': '1',
                                'data-value': '1',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '1' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Projectile velocity' },
                            {
                              type: 'div',
                              id: 'setRpgSpeed',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '800',
                                'data-min': '10',
                                'data-step': '1',
                                'data-value': '10',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '10' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Reload time (s)' },
                            {
                              type: 'div',
                              id: 'setRpgReload',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '5',
                                'data-min': '0.1',
                                'data-step': '0.05',
                                'data-value': '0.1',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '0.1' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Rate (RPM)' },
                            {
                              type: 'div',
                              id: 'setRpgCooldown',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '600',
                                'data-min': '24',
                                'data-step': '5',
                                'data-value': '24',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '24' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '+' }],
                                },
                              ],
                            },
                          ],
                        },
                        {
                          type: 'label',
                          children: [
                            { type: '#text', text: 'Recoil (%)' },
                            {
                              type: 'div',
                              id: 'setRpgRecoil',
                              classes: ['game-control', 'game-stepper'],
                              attrs: {
                                'data-game-control': 'stepper',
                                'data-max': '300',
                                'data-min': '0',
                                'data-step': '5',
                                'data-value': '100',
                                role: 'spinbutton',
                                tabindex: '0',
                              },
                              children: [
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '-1', tabindex: '-1', type: 'button' },
                                  children: [{ type: '#text', text: '−' }],
                                },
                                {
                                  type: 'span',
                                  classes: ['game-control-value'],
                                  attrs: { 'data-control-value': '' },
                                  children: [{ type: '#text', text: '100' }],
                                },
                                {
                                  type: 'button',
                                  classes: ['game-control-arrow'],
                                  attrs: { 'data-control-step': '1', tabindex: '-1', type: 'button' },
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
          id: 'adminPlayers',
          classes: ['admin-page', 'hide'],
          attrs: { 'data-admin-page': 'players' },
          children: [
            {
              type: 'button',
              id: 'nativeRosterTeamBtn',
              classes: ['secondary-btn'],
              attrs: { type: 'button' },
              text: 'Change team',
            },
            {
              type: 'div',
              id: 'adminBotsCard',
              classes: ['admin-player-toolbar'],
              attrs: { 'aria-label': 'Live bot controls' },
              children: [
                {
                  type: 'span',
                  id: 'adminBotSummary',
                  classes: ['admin-bot-summary'],
                  children: [{ type: '#text', text: `0/${MAX_MATCH_BOTS} BOTS` }],
                },
                {
                  type: 'label',
                  children: [
                    { type: 'span', children: [{ type: '#text', text: 'BOT DIFFICULTY' }] },
                    {
                      type: 'div',
                      id: 'adminBotDifficulty',
                      classes: ['game-control', 'game-cycle'],
                      attrs: {
                        'data-game-control': 'cycle',
                        'data-options':
                          '[{"value":"easy","label":"Easy"},{"value":"normal","label":"Normal"},{"value":"hard","label":"Hard"},{"value":"elite","label":"Elite"}]',
                        'data-value': 'normal',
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
                          children: [{ type: '#text', text: 'Normal' }],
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
              ],
            },
            { type: 'div', id: 'adminPlayerList', classes: ['admin-player-list'] },
          ],
        },
        {
          type: 'footer',
          classes: ['modal-foot', 'admin-footer'],
          children: [
            {
              type: 'div',
              id: 'adminStatus',
              classes: ['admin-status'],
              attrs: { 'aria-live': 'polite', role: 'status' },
            },
            { type: 'button', id: 'adminCancelBtn', classes: ['primary', 'modal-action'], text: 'Cancel' },
          ],
        },
      ],
    },
  ],
};
