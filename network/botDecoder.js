export // Each socket owns its baseline. Never apply a patch across a sequence gap.
function createBotDecoder() {
  let previous = [],
    seq = null;
  return (m) => {
    if (m.t === 'botState' && Number.isInteger(m.seq)) {
      previous = m.bots;
      seq = m.seq;
    } else if (m.t === 'botDelta') {
      if (
        seq === null ||
        m.seq !== seq + 1 ||
        m.bots.length !== previous.length ||
        m.bots.some((b, i) => b.id !== previous[i].id)
      ) {
        seq = null;
        return null;
      }
      previous = m.bots.map((b, i) => ({
        ...previous[i],
        ...b,
      }));
      seq = m.seq;
      return {
        ...m,
        t: 'botState',
        bots: previous,
      };
    }
    return m;
  };
}
