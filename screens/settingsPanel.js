function sensitivityRow(label, id, min, max) {
  return {
    type: 'label',
    classes: ['setting'],
    children: [
      { type: 'span', children: [{ type: '#text', text: label }] },
      {
        type: 'div',
        id,
        classes: ['game-slider-control'],
        attrs: {
          'data-game-control': 'slider', 'data-min': String(min), 'data-max': String(max),
          'data-step': '0.05', 'data-value': '1', role: 'slider', tabindex: '0',
        },
        children: [{ type: 'div', classes: ['game-slider-track'], attrs: { 'data-slider-track': '' },
          children: [
            { type: 'span', classes: ['game-slider-fill'], attrs: { 'data-slider-fill': '' } },
            { type: 'span', classes: ['game-slider-knob'], attrs: { 'data-slider-knob': '' } },
          ],
        }],
      },
      { type: 'output', id: id + 'Value' },
    ],
  };
}
export default {
  type: 'section',
  id: 'settingsPanel',
  classes: ['modal-screen', 'hide'],
  attrs: { 'aria-label': 'Player settings' },
  children: [
    {
      type: 'div',
      classes: ['modal-shell', 'settings-shell'],
      children: [
        {
          type: 'header',
          classes: ['modal-head'],
          children: [
            { type: 'div', children: [{ type: 'h2', children: [{ type: '#text', text: 'Settings' }] }] },
          ],
        },
        {
          type: 'div',
          classes: ['settings-tabs'],
          attrs: {
            'aria-label': 'Settings categories',
            'data-controller-primary-tabs': 'true',
            role: 'tablist',
          },
          children: [
            {
              type: 'button',
              classes: ['settings-tab', 'active'],
              attrs: { 'aria-selected': 'true', 'data-settings-tab': 'controls', role: 'tab', type: 'button' },
              children: [{ type: '#text', text: 'CONTROLS' }],
            },
            {
              type: 'button',
              classes: ['settings-tab'],
              attrs: { 'aria-selected': 'false', 'data-settings-tab': 'audio', role: 'tab', type: 'button' },
              children: [{ type: '#text', text: 'AUDIO' }],
            },
            {
              type: 'button',
              classes: ['settings-tab'],
              attrs: { 'aria-selected': 'false', 'data-settings-tab': 'display', role: 'tab', type: 'button' },
              children: [{ type: '#text', text: 'DISPLAY' }],
            },
            {
              type: 'button',
              id: 'settingsDeveloperTab',
              classes: ['settings-tab', 'hide'],
              attrs: {
                'aria-selected': 'false',
                'data-settings-tab': 'developer',
                role: 'tab',
                type: 'button',
              },
              children: [{ type: '#text', text: 'DEVELOPER' }],
            },
          ],
        },
        {
          type: 'div',
          classes: ['controller-menu-hint'],
          children: [{ type: '#text', text: 'LB/RB TABS · D-PAD MOVE · A SELECT / EDIT · B BACK' }],
        },
        {
          type: 'div',
          classes: ['settings-categories', 'player-settings-grid'],
          children: [
            {
              type: 'section',
              classes: ['settings-page', 'active'],
              attrs: { 'data-settings-page': 'controls' },
              children: [
                {
                  type: 'div',
                  classes: ['settings-category-head'],
                  children: [{ type: 'h3', children: [{ type: '#text', text: 'Mouse & touch' }] }],
                },
                {
                  type: 'div',
                  classes: ['settings-grid'],
                  children: [
                    {
                      type: 'label',
                      classes: ['setting'],
                      children: [
                        { type: 'span', children: [{ type: '#text', text: 'Mouse look speed' }] },
                        {
                          type: 'div',
                          id: 'playerLookSensitivity',
                          classes: ['game-slider-control'],
                          attrs: {
                            'data-game-control': 'slider',
                            'data-max': '2',
                            'data-min': '0.5',
                            'data-step': '0.05',
                            'data-value': '0.5',
                            role: 'slider',
                            tabindex: '0',
                          },
                          children: [
                            {
                              type: 'div',
                              classes: ['game-slider-track'],
                              attrs: { 'data-slider-track': '' },
                              children: [
                                {
                                  type: 'span',
                                  classes: ['game-slider-fill'],
                                  attrs: { 'data-slider-fill': '' },
                                },
                                {
                                  type: 'span',
                                  classes: ['game-slider-knob'],
                                  attrs: { 'data-slider-knob': '' },
                                },
                              ],
                            },
                          ],
                        },
                        { type: 'output', id: 'playerLookSensitivityValue' },
                      ],
                    },
                    {
                      type: 'label',
                      classes: ['setting'],
                      children: [
                        { type: 'span', children: [{ type: '#text', text: 'Mouse ADS speed' }] },
                        {
                          type: 'div',
                          id: 'playerAdsSensitivity',
                          classes: ['game-slider-control'],
                          attrs: {
                            'data-game-control': 'slider',
                            'data-max': '1.25',
                            'data-min': '0.35',
                            'data-step': '0.05',
                            'data-value': '0.35',
                            role: 'slider',
                            tabindex: '0',
                          },
                          children: [
                            {
                              type: 'div',
                              classes: ['game-slider-track'],
                              attrs: { 'data-slider-track': '' },
                              children: [
                                {
                                  type: 'span',
                                  classes: ['game-slider-fill'],
                                  attrs: { 'data-slider-fill': '' },
                                },
                                {
                                  type: 'span',
                                  classes: ['game-slider-knob'],
                                  attrs: { 'data-slider-knob': '' },
                                },
                              ],
                            },
                          ],
                        },
                        { type: 'output', id: 'playerAdsSensitivityValue' },
                      ],
                    },
                    {
                      type: 'label',
                      classes: ['setting', 'touch-setting'],
                      children: [
                        { type: 'span', children: [{ type: '#text', text: 'Touch look speed' }] },
                        {
                          type: 'div',
                          id: 'playerTouchSensitivity',
                          classes: ['game-slider-control'],
                          attrs: {
                            'data-game-control': 'slider',
                            'data-max': '2',
                            'data-min': '0.5',
                            'data-step': '0.05',
                            'data-value': '0.5',
                            role: 'slider',
                            tabindex: '0',
                          },
                          children: [
                            {
                              type: 'div',
                              classes: ['game-slider-track'],
                              attrs: { 'data-slider-track': '' },
                              children: [
                                {
                                  type: 'span',
                                  classes: ['game-slider-fill'],
                                  attrs: { 'data-slider-fill': '' },
                                },
                                {
                                  type: 'span',
                                  classes: ['game-slider-knob'],
                                  attrs: { 'data-slider-knob': '' },
                                },
                              ],
                            },
                          ],
                        },
                        { type: 'output', id: 'playerTouchSensitivityValue' },
                      ],
                    },
                    sensitivityRow('Touch ADS speed', 'playerTouchAdsSensitivity', 0.35, 1.25),
                  ],
                },
                {
                  type: 'div',
                  classes: ['settings-category-head'],
                  children: [{ type: 'h3', children: [{ type: '#text', text: 'Controller aiming' }] }],
                },
                {
                  type: 'div',
                  classes: ['settings-grid'],
                  children: [
                    sensitivityRow('Controller look speed', 'playerControllerLookSensitivity', 0.5, 2),
                    sensitivityRow('Controller ADS speed', 'playerControllerAdsSensitivity', 0.35, 1.25),
                    {
                      type: 'label',
                      classes: ['setting'],
                      children: [
                        { type: 'span', children: [{ type: '#text', text: 'Controller vertical speed' }] },
                        {
                          type: 'div',
                          id: 'playerControllerVerticalSensitivity',
                          classes: ['game-slider-control'],
                          attrs: {
                            'data-game-control': 'slider',
                            'data-max': '1.5',
                            'data-min': '0.5',
                            'data-step': '0.05',
                            'data-value': '1',
                            role: 'slider',
                            tabindex: '0',
                          },
                          children: [
                            {
                              type: 'div',
                              classes: ['game-slider-track'],
                              attrs: { 'data-slider-track': '' },
                              children: [
                                {
                                  type: 'span',
                                  classes: ['game-slider-fill'],
                                  attrs: { 'data-slider-fill': '' },
                                },
                                {
                                  type: 'span',
                                  classes: ['game-slider-knob'],
                                  attrs: { 'data-slider-knob': '' },
                                },
                              ],
                            },
                          ],
                        },
                        { type: 'output', id: 'playerControllerVerticalSensitivityValue' },
                      ],
                    },
                    {
                      type: 'label',
                      classes: ['setting', 'select-setting'],
                      children: [
                        { type: 'span', children: [{ type: '#text', text: 'Aim response curve' }] },
                        {
                          type: 'div',
                          id: 'playerControllerResponseCurve',
                          classes: ['input', 'game-control', 'game-cycle'],
                          attrs: {
                            'aria-label': 'Aim response curve',
                            'data-game-control': 'cycle',
                            'data-options':
                              '[{"value":"dynamic","label":"Dynamic"},{"value":"standard","label":"Standard"},{"value":"linear","label":"Linear"}]',
                            'data-value': 'dynamic',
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
                              children: [{ type: '#text', text: 'Dynamic' }],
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
                      classes: ['setting', 'setting-switch'],
                      children: [
                        { type: 'span', children: [{ type: '#text', text: 'Aim assist' }] },
                        {
                          type: 'button',
                          id: 'playerControllerAimAssist',
                          classes: ['switch-toggle', 'active'],
                          attrs: {
                            'aria-checked': 'true',
                            'aria-label': 'Aim assist',
                            role: 'switch',
                            type: 'button',
                          },
                          children: [{ type: 'span' }],
                        },
                      ],
                    },
                    {
                      type: 'label',
                      classes: ['setting'],
                      children: [
                        { type: 'span', children: [{ type: '#text', text: 'Left stick min deadzone' }] },
                        {
                          type: 'div',
                          id: 'playerControllerMoveDeadzone',
                          classes: ['game-slider-control'],
                          attrs: {
                            'data-game-control': 'slider',
                            'data-max': '0.25',
                            'data-min': '0.02',
                            'data-step': '0.01',
                            'data-value': '0.1',
                            role: 'slider',
                            tabindex: '0',
                          },
                          children: [
                            {
                              type: 'div',
                              classes: ['game-slider-track'],
                              attrs: { 'data-slider-track': '' },
                              children: [
                                {
                                  type: 'span',
                                  classes: ['game-slider-fill'],
                                  attrs: { 'data-slider-fill': '' },
                                },
                                {
                                  type: 'span',
                                  classes: ['game-slider-knob'],
                                  attrs: { 'data-slider-knob': '' },
                                },
                              ],
                            },
                          ],
                        },
                        { type: 'output', id: 'playerControllerMoveDeadzoneValue' },
                      ],
                    },
                    {
                      type: 'label',
                      classes: ['setting'],
                      children: [
                        { type: 'span', children: [{ type: '#text', text: 'Right stick min deadzone' }] },
                        {
                          type: 'div',
                          id: 'playerControllerLookDeadzone',
                          classes: ['game-slider-control'],
                          attrs: {
                            'data-game-control': 'slider',
                            'data-max': '0.25',
                            'data-min': '0.02',
                            'data-step': '0.01',
                            'data-value': '0.07',
                            role: 'slider',
                            tabindex: '0',
                          },
                          children: [
                            {
                              type: 'div',
                              classes: ['game-slider-track'],
                              attrs: { 'data-slider-track': '' },
                              children: [
                                {
                                  type: 'span',
                                  classes: ['game-slider-fill'],
                                  attrs: { 'data-slider-fill': '' },
                                },
                                {
                                  type: 'span',
                                  classes: ['game-slider-knob'],
                                  attrs: { 'data-slider-knob': '' },
                                },
                              ],
                            },
                          ],
                        },
                        { type: 'output', id: 'playerControllerLookDeadzoneValue' },
                      ],
                    },
                  ],
                },
              ],
            },
            {
              type: 'section',
              classes: ['settings-page'],
              attrs: { 'data-settings-page': 'audio', hidden: '', inert: '' },
              children: [
                {
                  type: 'div',
                  classes: ['settings-category-head'],
                  children: [{ type: 'h3', children: [{ type: '#text', text: 'Sound' }] }],
                },
                {
                  type: 'div',
                  classes: ['settings-grid'],
                  children: [
                    {
                      type: 'div',
                      classes: ['setting', 'setting-switch'],
                      children: [
                        { type: 'span', children: [{ type: '#text', text: 'Mute all audio' }] },
                        {
                          type: 'button',
                          id: 'playerMasterMute',
                          classes: ['switch-toggle'],
                          attrs: {
                            'aria-checked': 'false',
                            'aria-label': 'Mute all audio',
                            role: 'switch',
                            type: 'button',
                          },
                          children: [{ type: 'span' }],
                        },
                      ],
                    },
                    {
                      type: 'label',
                      classes: ['setting'],
                      children: [
                        { type: 'span', children: [{ type: '#text', text: 'Master volume' }] },
                        {
                          type: 'div',
                          id: 'playerMasterVolume',
                          classes: ['game-slider-control'],
                          attrs: {
                            'data-game-control': 'slider',
                            'data-max': '1',
                            'data-min': '0',
                            'data-step': '0.05',
                            'data-value': '0',
                            role: 'slider',
                            tabindex: '0',
                          },
                          children: [
                            {
                              type: 'div',
                              classes: ['game-slider-track'],
                              attrs: { 'data-slider-track': '' },
                              children: [
                                {
                                  type: 'span',
                                  classes: ['game-slider-fill'],
                                  attrs: { 'data-slider-fill': '' },
                                },
                                {
                                  type: 'span',
                                  classes: ['game-slider-knob'],
                                  attrs: { 'data-slider-knob': '' },
                                },
                              ],
                            },
                          ],
                        },
                        { type: 'output', id: 'playerMasterVolumeValue' },
                      ],
                    },
                    {
                      type: 'label',
                      classes: ['setting'],
                      children: [
                        { type: 'span', children: [{ type: '#text', text: 'SFX volume' }] },
                        {
                          type: 'div',
                          id: 'playerSfxVolume',
                          classes: ['game-slider-control'],
                          attrs: {
                            'data-game-control': 'slider',
                            'data-max': '1',
                            'data-min': '0',
                            'data-step': '0.05',
                            'data-value': '0',
                            role: 'slider',
                            tabindex: '0',
                          },
                          children: [
                            {
                              type: 'div',
                              classes: ['game-slider-track'],
                              attrs: { 'data-slider-track': '' },
                              children: [
                                {
                                  type: 'span',
                                  classes: ['game-slider-fill'],
                                  attrs: { 'data-slider-fill': '' },
                                },
                                {
                                  type: 'span',
                                  classes: ['game-slider-knob'],
                                  attrs: { 'data-slider-knob': '' },
                                },
                              ],
                            },
                          ],
                        },
                        { type: 'output', id: 'playerSfxVolumeValue' },
                      ],
                    },
                    {
                      type: 'label',
                      classes: ['setting'],
                      children: [
                        { type: 'span', children: [{ type: '#text', text: 'Music volume' }] },
                        {
                          type: 'div',
                          id: 'playerMusicVolume',
                          classes: ['game-slider-control'],
                          attrs: {
                            'data-game-control': 'slider',
                            'data-max': '1',
                            'data-min': '0',
                            'data-step': '0.05',
                            'data-value': '0',
                            role: 'slider',
                            tabindex: '0',
                          },
                          children: [
                            {
                              type: 'div',
                              classes: ['game-slider-track'],
                              attrs: { 'data-slider-track': '' },
                              children: [
                                {
                                  type: 'span',
                                  classes: ['game-slider-fill'],
                                  attrs: { 'data-slider-fill': '' },
                                },
                                {
                                  type: 'span',
                                  classes: ['game-slider-knob'],
                                  attrs: { 'data-slider-knob': '' },
                                },
                              ],
                            },
                          ],
                        },
                        { type: 'output', id: 'playerMusicVolumeValue' },
                      ],
                    },
                  ],
                },
              ],
            },
            {
              type: 'section',
              classes: ['settings-page'],
              attrs: { 'data-settings-page': 'display', hidden: '', inert: '' },
              children: [
                {
                  type: 'div',
                  classes: ['settings-category-head'],
                  children: [{ type: 'h3', children: [{ type: '#text', text: 'Graphics' }] }],
                },
                {
                  type: 'div',
                  classes: ['settings-grid'],
                  children: [
                    {
                      type: 'label',
                      classes: ['setting', 'select-setting'],
                      children: [
                        { type: 'span', children: [{ type: '#text', text: 'Graphics quality' }] },
                        {
                          type: 'div',
                          id: 'playerGraphics',
                          classes: ['input', 'game-control', 'game-cycle'],
                          attrs: {
                            'aria-label': '',
                            'data-game-control': 'cycle',
                            'data-options':
                              '[{"value":"auto","label":"Auto"},{"value":"low","label":"Low"},{"value":"medium","label":"Medium"},{"value":"high","label":"High"}]',
                            'data-value': 'low',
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
                              children: [{ type: '#text', text: 'Low' }],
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
                      classes: ['setting', 'setting-switch'],
                      children: [
                        { type: 'span', children: [{ type: '#text', text: 'Fullscreen' }] },
                        {
                          type: 'button',
                          id: 'settingsFullscreenBtn',
                          classes: ['switch-toggle'],
                          attrs: {
                            'aria-checked': 'false',
                            'aria-label': 'Fullscreen',
                            role: 'switch',
                            type: 'button',
                          },
                          children: [{ type: 'span' }],
                        },
                      ],
                    },
                  ],
                },
                {
                  type: 'button',
                  id: 'nativeVersionBtn',
                  classes: ['native-version-button'],
                  attrs: { type: 'button', 'data-app-version': '', 'aria-label': 'Breach version' },
                  text: 'Breach',
                },
              ],
            },
            {
              type: 'section',
              classes: ['settings-page'],
              attrs: { 'data-settings-page': 'developer', hidden: '', inert: '' },
              children: [
                {
                  type: 'div',
                  classes: ['settings-category-head'],
                  children: [{ type: 'h3', children: [{ type: '#text', text: 'Diagnostics' }] }],
                },
                {
                  type: 'div',
                  classes: ['settings-grid', 'diagnostics-settings-grid'],
                  children: [
                    {
                      type: 'div',
                      classes: ['setting', 'setting-action', 'diagnostics-toggle-card'],
                      children: [
                        { type: 'span', children: [{ type: '#text', text: 'Recording' }] },
                        {
                          type: 'button',
                          id: 'playerDiagnosticsBtn',
                          classes: ['secondary-btn', 'diagnostics-toggle-btn'],
                          attrs: { 'aria-pressed': 'false', type: 'button' },
                          children: [{ type: '#text', text: 'START RECORDING' }],
                        },
                      ],
                    },
                    {
                      type: 'div',
                      classes: ['setting', 'diagnostics-status-card'],
                      children: [
                        { type: 'span', children: [{ type: '#text', text: 'Status' }] },
                        { type: 'output', id: 'diagnosticsStatus', children: [{ type: '#text', text: 'OFF' }] },
                      ],
                    },
                    {
                      type: 'div',
                      classes: ['setting', 'diagnostics-log-card'],
                      children: [
                        { type: 'span', children: [{ type: '#text', text: 'Data' }] },
                        {
                          type: 'div',
                          classes: ['diagnostics-log-actions'],
                          children: [
                            {
                              type: 'button',
                              id: 'diagnosticsExportBtn',
                              classes: ['secondary-btn'],
                              attrs: { type: 'button' },
                              children: [{ type: '#text', text: 'DOWNLOAD' }],
                            },
                            {
                              type: 'button',
                              id: 'diagnosticsClearBtn',
                              classes: ['secondary-btn'],
                              attrs: { type: 'button' },
                              children: [{ type: '#text', text: 'CLEAR' }],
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
          classes: ['modal-foot', 'settings-actions'],
          children: [
            { type: 'span', id: 'settingsStatus', classes: ['admin-status'] },
            {
              type: 'button',
              id: 'settingsResetBtn',
              classes: ['secondary-btn'],
              children: [{ type: '#text', text: 'RESET DEFAULTS' }],
            },
            {
              type: 'button',
              id: 'settingsCloseBtn',
              classes: ['primary', 'modal-action'],
              children: [{ type: '#text', text: 'CLOSE' }],
              attrs: { hidden: '' },
            },
          ],
        },
      ],
    },
  ],
};
