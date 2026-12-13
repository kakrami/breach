export default {
  type: 'section',
  id: 'gameTextEditor',
  classes: ['game-text-editor', 'hide'],
  attrs: { 'aria-label': 'Breach text editor' },
  children: [
    {
      type: 'div',
      classes: ['game-text-editor-shell'],
      children: [
        {
          type: 'header',
          children: [
            {
              type: 'div',
              children: [
                { type: 'h2', id: 'gameTextEditorTitle', children: [{ type: '#text', text: 'Text' }] },
              ],
            },
          ],
        },
        {
          type: 'div',
          classes: ['game-text-editor-display'],
          children: [
            { type: 'span', id: 'gameTextEditorValue' },
            { type: 'span', classes: ['chat-caret'], attrs: { 'aria-hidden': 'true' } },
            { type: 'span', id: 'gameTextEditorPlaceholder', classes: ['game-text-editor-placeholder'] },
          ],
        },
        {
          type: 'div',
          id: 'gameTextKeyboard',
          classes: ['chat-keyboard', 'game-text-keyboard'],
          children: [
            {
              type: 'div',
              id: 'nativeTextKeysScroll',
              classes: ['native-keyboard-scroll'],
              children: [
                {
                  type: 'div',
                  classes: ['chat-key-row', 'chat-key-row-numbers'],
                  children: [
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': '1', type: 'button' },
                      children: [{ type: '#text', text: '1' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': '2', type: 'button' },
                      children: [{ type: '#text', text: '2' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': '3', type: 'button' },
                      children: [{ type: '#text', text: '3' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': '4', type: 'button' },
                      children: [{ type: '#text', text: '4' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': '5', type: 'button' },
                      children: [{ type: '#text', text: '5' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': '6', type: 'button' },
                      children: [{ type: '#text', text: '6' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': '7', type: 'button' },
                      children: [{ type: '#text', text: '7' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': '8', type: 'button' },
                      children: [{ type: '#text', text: '8' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': '9', type: 'button' },
                      children: [{ type: '#text', text: '9' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': '0', type: 'button' },
                      children: [{ type: '#text', text: '0' }],
                    },
                  ],
                },
                {
                  type: 'div',
                  classes: ['chat-key-row'],
                  children: [
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': 'q', type: 'button' },
                      children: [{ type: '#text', text: 'Q' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': 'w', type: 'button' },
                      children: [{ type: '#text', text: 'W' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': 'e', type: 'button' },
                      children: [{ type: '#text', text: 'E' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': 'r', type: 'button' },
                      children: [{ type: '#text', text: 'R' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': 't', type: 'button' },
                      children: [{ type: '#text', text: 'T' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': 'y', type: 'button' },
                      children: [{ type: '#text', text: 'Y' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': 'u', type: 'button' },
                      children: [{ type: '#text', text: 'U' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': 'i', type: 'button' },
                      children: [{ type: '#text', text: 'I' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': 'o', type: 'button' },
                      children: [{ type: '#text', text: 'O' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': 'p', type: 'button' },
                      children: [{ type: '#text', text: 'P' }],
                    },
                  ],
                },
                {
                  type: 'div',
                  classes: ['chat-key-row', 'chat-key-row-middle'],
                  children: [
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': 'a', type: 'button' },
                      children: [{ type: '#text', text: 'A' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': 's', type: 'button' },
                      children: [{ type: '#text', text: 'S' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': 'd', type: 'button' },
                      children: [{ type: '#text', text: 'D' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': 'f', type: 'button' },
                      children: [{ type: '#text', text: 'F' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': 'g', type: 'button' },
                      children: [{ type: '#text', text: 'G' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': 'h', type: 'button' },
                      children: [{ type: '#text', text: 'H' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': 'j', type: 'button' },
                      children: [{ type: '#text', text: 'J' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': 'k', type: 'button' },
                      children: [{ type: '#text', text: 'K' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': 'l', type: 'button' },
                      children: [{ type: '#text', text: 'L' }],
                    },
                  ],
                },
                {
                  type: 'div',
                  classes: ['chat-key-row'],
                  children: [
                    {
                      type: 'button',
                      id: 'gameTextShiftBtn',
                      classes: ['chat-key', 'chat-key-wide'],
                      attrs: { 'data-editor-action': 'shift', type: 'button' },
                      children: [{ type: '#text', text: 'CAPS' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': 'z', type: 'button' },
                      children: [{ type: '#text', text: 'Z' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': 'x', type: 'button' },
                      children: [{ type: '#text', text: 'X' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': 'c', type: 'button' },
                      children: [{ type: '#text', text: 'C' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': 'v', type: 'button' },
                      children: [{ type: '#text', text: 'V' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': 'b', type: 'button' },
                      children: [{ type: '#text', text: 'B' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': 'n', type: 'button' },
                      children: [{ type: '#text', text: 'N' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': 'm', type: 'button' },
                      children: [{ type: '#text', text: 'M' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key', 'chat-key-wide'],
                      attrs: { 'data-editor-action': 'backspace', type: 'button' },
                      children: [{ type: '#text', text: '⌫' }],
                    },
                  ],
                },
                {
                  type: 'div',
                  classes: ['chat-key-row', 'chat-key-row-bottom'],
                  children: [
                    {
                      type: 'button',
                      classes: ['chat-key'],
                      attrs: { 'data-editor-char': '-', type: 'button' },
                      children: [{ type: '#text', text: '-' }],
                    },
                    {
                      type: 'button',
                      classes: ['chat-key', 'chat-key-space'],
                      attrs: { 'data-editor-action': 'space', type: 'button' },
                      children: [{ type: '#text', text: 'SPACE' }],
                    },
                  ],
                },
              ],
            },
            {
              type: 'div',
              id: 'nativeTextKeysFooter',
              classes: ['native-keyboard-footer'],
              children: [
                {
                  type: 'button',
                  id: 'gameTextEditorCancel',
                  classes: ['chat-key', 'chat-key-command'],
                  attrs: { 'data-editor-action': 'cancel', type: 'button' },
                  children: [{ type: '#text', text: 'CANCEL' }],
                },
                {
                  type: 'button',
                  classes: ['chat-key', 'chat-key-command', 'chat-key-send'],
                  attrs: { 'data-editor-action': 'done', type: 'button' },
                  children: [{ type: '#text', text: 'DONE' }],
                },
              ],
            },
          ],
        },
        {
          type: 'div',
          classes: ['controller-menu-hint', 'controller-keyboard-hint'],
          children: [
            { type: '#text', text: 'A SELECT · X BACKSPACE · Y SPACE · RS CAPS · MENU DONE · B CANCEL' },
          ],
        },
      ],
    },
  ],
};
