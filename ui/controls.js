export function installControlsSystem({ widgetsSystem, controlsSystem, devicesSystem }) {
  // Breach-owned UI controls. No native browser inputs, selects or range widgets are used.
  function controlNumber(el, key, fallback) {
    const n = Number(el?.dataset?.[key]);
    return Number.isFinite(n) ? n : fallback;
  }
  function controlDecimals(step) {
    const raw = String(step ?? '1');
    return raw.includes('.') ? Math.min(3, raw.split('.')[1].length) : 0;
  }
  function gameCycleOptions(el) {
    try {
      return JSON.parse(el?.dataset?.options || '[]');
    } catch {
      return [];
    }
  }
  function renderGameControl(el) {
    if (!el) return;
    const type = el.dataset?.gameControl,
      value = String(el.__gameValue ?? el.dataset?.value ?? '');
    if (type === 'cycle') {
      const option = gameCycleOptions(el).find((o) => String(o.value) === value) || gameCycleOptions(el)[0];
      const out = el.querySelector('[data-control-value]');
      if (out) out.textContent = option?.label ?? value;
    } else if (type === 'stepper') {
      const out = el.querySelector('[data-control-value]');
      if (out) {
        const step = controlNumber(el, 'step', 1);
        out.textContent = Number.isFinite(Number(value)) ? Number(value).toFixed(controlDecimals(step)) : value;
      }
      el.setAttribute('aria-valuenow', value);
    } else if (type === 'slider') {
      const min = controlNumber(el, 'min', 0),
        max = controlNumber(el, 'max', 1),
        n = Math.max(min, Math.min(max, Number(value) || 0)),
        pct = max > min ? ((n - min) / (max - min)) * 100 : 0;
      const fill = el.querySelector('[data-slider-fill]'),
        knob = el.querySelector('[data-slider-knob]');
      if (fill) fill.style.width = `${pct}%`;
      if (knob) knob.style.left = `${pct}%`;
      el.setAttribute('aria-valuenow', String(n));
    } else if (type === 'text') {
      const out = el.querySelector('[data-control-value]');
      if (out) {
        out.textContent = value || el.dataset.placeholder || '';
        out.classList.toggle('placeholder', !value);
      }
    }
  }
  function setGameControlValue(el, value, { emitInput = false, emitChange = false } = {}) {
    if (!el) return false;
    const type = el.dataset?.gameControl;
    let next = String(value ?? '');
    if (type === 'cycle') {
      const opts = gameCycleOptions(el);
      if (opts.length && !opts.some((o) => String(o.value) === next)) next = String(opts[0].value);
    } else if (type === 'stepper' || type === 'slider') {
      const min = controlNumber(el, 'min', -Infinity),
        max = controlNumber(el, 'max', Infinity),
        step = controlNumber(el, 'step', 1);
      let n = Number(next);
      if (!Number.isFinite(n)) n = Number.isFinite(min) ? min : 0;
      n = Math.max(min, Math.min(max, n));
      if (Number.isFinite(step) && step > 0 && Number.isFinite(min))
        n = min + Math.round((n - min) / step) * step;
      next = String(Number(n.toFixed(Math.max(0, controlDecimals(step)))));
    } else if (type === 'text') {
      {
        const max = Math.max(1, Number(el.dataset.maxlength) || 64);
        next = el.id === 'nameInput' ? Array.from(next).slice(0, max).join('') : next.slice(0, max);
      }
    }
    const previous = String(el.value ?? el.__gameValue ?? el.dataset?.value ?? '');
    el.value = next;
    const changed = next !== previous;
    if (emitInput)
      el.dispatchEvent(
        new Event('input', {
          bubbles: true,
        }),
      );
    if (emitChange && changed)
      el.dispatchEvent(
        new Event('change', {
          bubbles: true,
        }),
      );
    return changed;
  }
  function adjustGameControl(el, dir, { commit = true } = {}) {
    if (!el || !dir || el.disabled || el.classList?.contains('disabled')) return false;
    const type = el.dataset?.gameControl;
    if (type === 'cycle') {
      const opts = gameCycleOptions(el);
      if (!opts.length) return false;
      const cur = Math.max(
          0,
          opts.findIndex((o) => String(o.value) === String(el.value)),
        ),
        next = Math.max(0, Math.min(opts.length - 1, cur + (dir > 0 ? 1 : -1)));
      if (next === cur) return true;
      setGameControlValue(el, opts[next].value, {
        emitInput: true,
        emitChange: commit,
      });
      return true;
    }
    if (type === 'stepper' || type === 'slider') {
      const step = controlNumber(el, 'step', 1);
      setGameControlValue(el, (Number(el.value) || 0) + step * (dir > 0 ? 1 : -1), {
        emitInput: true,
        emitChange: commit,
      });
      return true;
    }
    return false;
  }
  function initGameControls() {
    for (const el of widgetsSystem.tree.querySelectorAll('[data-game-control]')) {
      const type = el.dataset.gameControl,
        initial = el.dataset.value ?? '';
      if (type === 'text') {
        let current = initial;
        Object.defineProperty(el, 'value', {
          configurable: true,
          get() {
            return current;
          },
          set(v) {
            const text = String(v ?? ''),
              max = Math.max(1, Number(el.dataset.maxlength) || 64);
            current = el.id === 'nameInput' ? Array.from(text).slice(0, max).join('') : text.slice(0, max);
            el.__gameValue = current;
            el.dataset.value = current;
            renderGameControl(el);
          },
        });
        el.value = initial;
      } else {
        let current = initial;
        Object.defineProperty(el, 'value', {
          configurable: true,
          get() {
            return current;
          },
          set(v) {
            current = String(v ?? '');
            el.__gameValue = current;
            el.dataset.value = current;
            renderGameControl(el);
          },
        });
        Object.defineProperty(el, 'disabled', {
          configurable: true,
          get() {
            return el.classList.contains('disabled');
          },
          set(v) {
            el.classList.toggle('disabled', !!v);
            el.setAttribute('aria-disabled', v ? 'true' : 'false');
            for (const b of el.querySelectorAll('button')) b.disabled = !!v;
          },
        });
        for (const key of ['min', 'max', 'step'])
          Object.defineProperty(el, key, {
            configurable: true,
            get() {
              return el.dataset[key] ?? '';
            },
          });
        el.value = initial;
        for (const btn of el.querySelectorAll('[data-control-step]')) {
          const dir = Number(btn.dataset.controlStep) || 0;
          const clear = () => {
            delete el.dataset.pressedStep;
            btn.classList.remove('pressed');
          };
          widgetsSystem.uiGestures.bind(btn, {
            start: (state) => {
              state.initial = String(el.value);
              state.started = performance.now();
              state.next = state.started + 360;
              el.dataset.pressedStep = String(dir);
              btn.classList.add('pressed');
              adjustGameControl(el, dir, {
                commit: false,
              });
            },
            tick: (state, now) => {
              if (now < state.next) return;
              adjustGameControl(el, dir, {
                commit: false,
              });
              const held = now - state.started;
              state.next = now + (held >= 2400 ? 42 : held >= 1200 ? 68 : 105);
            },
            finish: (state) => {
              clear();
              if (String(el.value) !== state.initial)
                el.dispatchEvent(
                  new Event('change', {
                    bubbles: true,
                  }),
                );
            },
            cancel: (state) => {
              clear();
              setGameControlValue(el, state.initial, {
                emitInput: true,
                emitChange: true,
              });
            },
          });
          // A pointer hold has already applied its steps. Keyboard/AT activation
          // has no pointer contact and performs one normal committed adjustment.
          btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (e.detail === 0) adjustGameControl(el, dir);
          });
        }
        if (type === 'slider') {
          const fromPoint = (x) => {
            const r = (el.querySelector('.game-slider-track') || el).getBoundingClientRect(),
              min = controlNumber(el, 'min', 0),
              max = controlNumber(el, 'max', 1);
            setGameControlValue(
              el,
              min + (max - min) * Math.max(0, Math.min(1, (x - r.left) / Math.max(1, r.width))),
              {
                emitInput: true,
              },
            );
          };
          widgetsSystem.uiGestures.bind(el, {
            start: (state, e) => {
              state.initial = String(el.value);
              fromPoint(e.clientX);
            },
            move: (_, e) => fromPoint(e.clientX),
            finish: (state, e) => {
              fromPoint(e.clientX);
              if (String(el.value) !== state.initial)
                el.dispatchEvent(
                  new Event('change', {
                    bubbles: true,
                  }),
                );
            },
            cancel: (state) =>
              setGameControlValue(el, state.initial, {
                emitInput: true,
                emitChange: true,
              }),
          });
        }
        el.addEventListener('keydown', (e) => {
          if (devicesSystem.controllerInputActive()) {
            if (e.key.startsWith('Arrow')) e.preventDefault();
            return;
          }
          if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
            e.preventDefault();
            adjustGameControl(el, -1);
          } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
            e.preventDefault();
            adjustGameControl(el, 1);
          }
        });
      }
    }
  }
  function bindControls() {
    controlsSystem.$ = (id) => widgetsSystem.tree.getElementById(id);
  }
  Object.assign(controlsSystem, { setGameControlValue, adjustGameControl, initGameControls, bindControls });
}
