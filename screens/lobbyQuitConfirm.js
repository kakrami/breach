export default {
  type: 'section',
  id: 'lobbyQuitConfirm',
  classes: ['lobby-quit-confirm', 'hide'],
  attrs: { 'aria-label': 'Leave lobby confirmation', 'aria-modal': 'true', role: 'dialog' },
  children: [
    {
      type: 'div',
      classes: ['lobby-quit-card'],
      children: [
        { type: 'h2', children: [{ type: '#text', text: 'Leave lobby?' }] },
        {
          type: 'div',
          classes: ['lobby-quit-actions'],
          children: [
            {
              type: 'button',
              id: 'lobbyQuitStayBtn',
              classes: ['secondary-btn'],
              attrs: { 'data-controller-default': 'true', type: 'button' },
              children: [{ type: '#text', text: 'CANCEL' }],
            },
            {
              type: 'button',
              id: 'lobbyQuitLeaveBtn',
              classes: ['secondary-btn', 'danger'],
              attrs: { type: 'button' },
              children: [{ type: '#text', text: 'LEAVE LOBBY' }],
            },
          ],
        },
        {
          type: 'div',
          classes: ['controller-menu-hint'],
          children: [{ type: '#text', text: 'A SELECT · B CANCEL' }],
        },
      ],
    },
  ],
};
