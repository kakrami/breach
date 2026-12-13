export default {
  type: 'section',
  id: 'entryScreen',
  classes: ['entry-screen'],
  attrs: { 'aria-label': 'Enter Breach' },
  children: [
    {
      type: 'div',
      classes: ['entry-card'],
      children: [
        {
          type: 'div',
          classes: ['entry-mark'],
          children: [
            { type: 'svg', classes: ['brand-icon'], children: [{ type: 'use', attrs: { href: '#i-mark' } }] },
          ],
        },
        { type: 'div', classes: ['entry-brand'], children: [{ type: '#text', text: 'BREACH' }] },
        { type: 'div', classes: ['entry-version'], attrs: { 'data-app-version': '' } },
        {
          type: 'button',
          id: 'enterFullscreenBtn',
          classes: ['entry-button'],
          attrs: { type: 'button' },
          children: [
            { type: 'svg', classes: ['ui-icon'], children: [{ type: 'use', attrs: { href: '#i-full' } }] },
            { type: 'span', children: [{ type: '#text', text: 'ENTER BREACH' }] },
          ],
        },
        { type: 'div', id: 'entryStatus', classes: ['entry-status'] },
      ],
    },
  ],
};
