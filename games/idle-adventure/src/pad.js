/* Local, standard-mapped Gamepad input; never resuming from an already-held control. */
(function (root) {
  'use strict';
  function tracker() {
    var key = '', armed = false, previous = '';
    function reset() { key = ''; armed = false; previous = ''; }
    function poll(pads) {
      var list = Array.prototype.filter.call(pads || [], function (p) { return p && p.connected !== false && p.mapping === 'standard'; });
      var p = list.find(function (x) { return x.index + ':' + x.id === key; }) || list[0];
      if (!p) { reset(); return { present: false }; }
      var same = key === p.index + ':' + p.id;
      if (!same) { reset(); key = p.index + ':' + p.id; }
      var buttons = p.buttons || [], axes = p.axes || [];
      function down(i) { return !!(buttons[i] && (buttons[i].pressed || buttons[i].value >= 0.65)); }
      var engaged = Array.prototype.some.call(buttons, function (b) { return b && (b.pressed || b.value >= 0.35); }) || Array.prototype.some.call(axes, function (x) { return Math.abs(x) > 0.35; });
      if (!engaged) { armed = true; previous = ''; return { present: true }; }
      var command = down(9) ? 'pause' : down(1) ? 'back' : down(0) ? 'activate' : down(12) || axes[1] < -0.62 ? 'prev' : down(13) || axes[1] > 0.62 ? 'next' : down(14) || axes[0] < -0.62 ? 'prev' : down(15) || axes[0] > 0.62 ? 'next' : '';
      // Consume the entire deflection/press until a fresh neutral observation; no auto-repeat or axis jitter.
      if (!armed || !command || previous) return { present: true };
      armed = false; previous = command;
      return { present: true, command: command };
    }
    return { reset: reset, poll: poll };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = tracker;
  else root.IAPad = tracker;
})(this);
