export default {
  type: 'section',
  id: 'loadoutPanel',
  classes: ['modal-screen', 'hide'],
  attrs: { 'aria-label': 'Change loadout' },
  children: [
    {
      type: 'div',
      classes: ['modal-shell', 'loadout-shell'],
      children: [
        {
          type: 'div',
          classes: ['loadout-editor', 'loadout-workspace', 'class-flow-workspace'],
          attrs: { 'data-loadout-workspace': 'match', 'data-view': 'classes' },
          children: [
            {
              type: 'section',
              classes: ['loadout-classes-view', 'active'],
              attrs: { 'data-loadout-classes-view': 'match' },
              children: [
                {
                  type: 'header',
                  classes: ['class-browser-head'],
                  children: [
                    {
                      type: 'div',
                      children: [{ type: 'h3', children: [{ type: '#text', text: 'YOUR CLASSES' }] }],
                    },
                  ],
                },
                {
                  type: 'div',
                  classes: ['loadout-class-list'],
                  attrs: { 'data-loadout-class-strip': 'match', role: 'list', 'aria-label': 'Loadout classes' },
                },
              ],
            },
            {
              type: 'section',
              classes: ['loadout-class-view'],
              attrs: { 'data-loadout-class-view': 'match', hidden: '', inert: '' },
              children: [
                {
                  type: 'header',
                  classes: ['loadout-view-nav'],
                  children: [
                    {
                      type: 'button',
                      classes: ['gunsmith-back'],
                      attrs: { 'data-loadout-back-classes': 'match', type: 'button' },
                      children: [{ type: '#text', text: '‹ CLASSES' }],
                    },
                    {
                      type: 'div',
                      children: [
                        {
                          type: 'button',
                          classes: ['class-name-edit'],
                          attrs: {
                            'data-loadout-class-name-edit': 'match',
                            'data-loadout-overview-name': 'match',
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
                      attrs: { 'data-loadout-edit-item': 'match-primary', type: 'button' },
                      children: [
                        { type: 'span', children: [{ type: '#text', text: 'PRIMARY' }] },
                        {
                          type: 'strong',
                          attrs: { 'data-loadout-overview-weapon': 'match-primary' },
                          children: [{ type: '#text', text: 'ASSAULT RIFLE' }],
                        },
                        { type: 'small', attrs: { 'data-loadout-overview-mods': 'match-primary', hidden: '' } },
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
                      attrs: { 'data-loadout-edit-item': 'match-secondary', type: 'button' },
                      children: [
                        { type: 'span', children: [{ type: '#text', text: 'SECONDARY' }] },
                        {
                          type: 'strong',
                          attrs: { 'data-loadout-overview-weapon': 'match-secondary' },
                          children: [{ type: '#text', text: 'GLOCK' }],
                        },
                        {
                          type: 'small',
                          attrs: { 'data-loadout-overview-mods': 'match-secondary', hidden: '' },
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
                      attrs: { 'data-loadout-edit-item': 'match-tactical', type: 'button' },
                      children: [
                        { type: 'span', children: [{ type: '#text', text: 'TACTICAL' }] },
                        {
                          type: 'strong',
                          attrs: { 'data-loadout-overview-equipment': 'match-tactical' },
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
                      attrs: { 'data-loadout-edit-item': 'match-lethal', type: 'button' },
                      children: [
                        { type: 'span', children: [{ type: '#text', text: 'LETHAL' }] },
                        {
                          type: 'strong',
                          attrs: { 'data-loadout-overview-equipment': 'match-lethal' },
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
              attrs: { 'data-loadout-item-view': 'match', hidden: '', inert: '' },
              children: [
                {
                  type: 'header',
                  classes: ['loadout-view-nav', 'item-view-nav'],
                  children: [
                    {
                      type: 'button',
                      classes: ['gunsmith-back'],
                      attrs: { 'data-loadout-back-class': 'match', type: 'button' },
                      children: [{ type: '#text', text: '‹ CLASS' }],
                    },
                    {
                      type: 'div',
                      children: [
                        {
                          type: 'span',
                          attrs: { 'data-loadout-item-kicker': 'match' },
                          children: [{ type: '#text', text: 'PRIMARY WEAPON' }],
                        },
                        {
                          type: 'h3',
                          attrs: { 'data-loadout-item-title': 'match' },
                          children: [{ type: '#text', text: 'ASSAULT RIFLE' }],
                        },
                      ],
                    },
                    {
                      type: 'button',
                      classes: ['gunsmith-change-weapon', 'item-view-swap'],
                      attrs: {
                        'data-loadout-item-swap': 'match',
                        'data-loadout-weapon-picker-toggle': 'match-primary',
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
                      attrs: { 'data-loadout-weapon-page': 'match-primary', hidden: '', inert: '' },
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
                                        'data-loadout-preview': 'match-primary',
                                        'aria-label': 'Primary weapon preview',
                                      },
                                    },
                                    {
                                      type: 'div',
                                      classes: ['gunsmith-callout-overlay'],
                                      attrs: { 'data-gunsmith-callouts': 'match-primary' },
                                    },
                                    {
                                      type: 'span',
                                      classes: ['loadout-preview-hint'],
                                      children: [
                                        {
                                          type: 'span',
                                          classes: ['loadout-preview-hint-touch'],
                                          children: [{ type: '#text', text: 'DRAG TO ROTATE · TAP A PART' }],
                                        },
                                        {
                                          type: 'span',
                                          classes: ['loadout-preview-hint-controller'],
                                          children: [
                                            { type: '#text', text: 'RIGHT STICK ROTATE · LT ADS · A SELECT' },
                                          ],
                                        },
                                      ],
                                    },
                                    {
                                      type: 'button',
                                      classes: ['gunsmith-ads-preview'],
                                      attrs: {
                                        'data-loadout-ads-preview': 'match-primary',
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
                                  attrs: { 'data-loadout-stats': 'match-primary' },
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
                                  attrs: { 'data-gunsmith-weapon-picker': 'match-primary', hidden: '' },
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
                                      attrs: { 'data-loadout-grid': 'match-primary' },
                                    },
                                  ],
                                },
                                {
                                  type: 'div',
                                  classes: ['attachment-editor'],
                                  attrs: { 'data-attachment-editor': 'match-primary' },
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
                      attrs: { 'data-loadout-weapon-page': 'match-secondary', hidden: '', inert: '' },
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
                                        'data-loadout-preview': 'match-secondary',
                                        'aria-label': 'Secondary weapon preview',
                                      },
                                    },
                                    {
                                      type: 'div',
                                      classes: ['gunsmith-callout-overlay'],
                                      attrs: { 'data-gunsmith-callouts': 'match-secondary' },
                                    },
                                    {
                                      type: 'span',
                                      classes: ['loadout-preview-hint'],
                                      children: [
                                        {
                                          type: 'span',
                                          classes: ['loadout-preview-hint-touch'],
                                          children: [{ type: '#text', text: 'DRAG TO ROTATE · TAP A PART' }],
                                        },
                                        {
                                          type: 'span',
                                          classes: ['loadout-preview-hint-controller'],
                                          children: [
                                            { type: '#text', text: 'RIGHT STICK ROTATE · LT ADS · A SELECT' },
                                          ],
                                        },
                                      ],
                                    },
                                    {
                                      type: 'button',
                                      classes: ['gunsmith-ads-preview'],
                                      attrs: {
                                        'data-loadout-ads-preview': 'match-secondary',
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
                                  attrs: { 'data-loadout-stats': 'match-secondary' },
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
                                  attrs: { 'data-gunsmith-weapon-picker': 'match-secondary', hidden: '' },
                                  children: [
                                    {
                                      type: 'header',
                                      children: [
                                        {
                                          type: 'strong',
                                          children: [{ type: '#text', text: 'SECONDARY WEAPON' }],
                                        },
                                      ],
                                    },
                                    {
                                      type: 'div',
                                      classes: ['loadout-choice-grid', 'secondary-grid'],
                                      attrs: { 'data-loadout-grid': 'match-secondary' },
                                    },
                                  ],
                                },
                                {
                                  type: 'div',
                                  classes: ['attachment-editor'],
                                  attrs: { 'data-attachment-editor': 'match-secondary' },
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
                      attrs: { 'data-loadout-equipment-page': 'match-tactical', hidden: '', inert: '' },
                      children: [
                        {
                          type: 'div',
                          classes: ['equipment-editor-card'],
                          children: [
                            {
                              type: 'header',
                              children: [{ type: 'span', children: [{ type: '#text', text: 'TACTICAL' }] }],
                            },
                            {
                              type: 'div',
                              classes: ['loadout-choice-grid', 'utility-grid', 'equipment-choice-grid'],
                              attrs: { 'data-loadout-grid': 'match-tactical' },
                            },
                          ],
                        },
                      ],
                    },
                    {
                      type: 'section',
                      classes: ['loadout-equipment-page'],
                      attrs: { 'data-loadout-equipment-page': 'match-lethal', hidden: '', inert: '' },
                      children: [
                        {
                          type: 'div',
                          classes: ['equipment-editor-card'],
                          children: [
                            {
                              type: 'header',
                              children: [{ type: 'span', children: [{ type: '#text', text: 'LETHAL' }] }],
                            },
                            {
                              type: 'div',
                              classes: ['loadout-choice-grid', 'utility-grid', 'equipment-choice-grid'],
                              attrs: { 'data-loadout-grid': 'match-lethal' },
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
          classes: ['modal-foot', 'loadout-foot'],
          children: [
            { type: 'span', id: 'loadoutStatus', classes: ['admin-status'] },
            {
              type: 'button',
              id: 'loadoutCloseBtn',
              classes: ['primary', 'modal-action'],
              children: [{ type: '#text', text: 'CLOSE' }],
            },
          ],
        },
      ],
    },
  ],
};
