export default {
  type: 'section',
  id: 'mapDeleteConfirm',
  classes: ['lobby-quit-confirm', 'hide'],
  attrs: { 'aria-label': 'Delete map confirmation', 'aria-modal': 'true', role: 'dialog' },
  children: [
    {
      type: 'div',
      classes: ['lobby-quit-card'],
      children: [
        { type: 'h2', children: [{ type: '#text', text: 'Delete map?' }] },
        {
          type: 'p',
          id: 'mapDeleteConfirmText',
          children: [{ type: '#text', text: 'This map and its saved revisions will be removed from My Maps.' }],
        },
        {
          type: 'div',
          classes: ['lobby-quit-actions'],
          children: [
            {
              type: 'button',
              id: 'mapDeleteCancelBtn',
              classes: ['secondary-btn'],
              attrs: { 'data-controller-default': 'true', type: 'button' },
              children: [{ type: '#text', text: 'KEEP MAP' }],
            },
            {
              type: 'button',
              id: 'mapDeleteConfirmBtn',
              classes: ['secondary-btn', 'danger'],
              attrs: { type: 'button' },
              children: [{ type: '#text', text: 'DELETE MAP' }],
            },
          ],
        },
        {
          type: 'div',
          classes: ['controller-menu-hint'],
          children: [{ type: '#text', text: 'A SELECT · B KEEP MAP' }],
        },
      ],
    },
  ],
};
