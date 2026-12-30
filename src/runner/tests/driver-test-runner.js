import test from 'ava';

import { DriverTestRunner, isDesiredSettingResponse } from '../driver-test-runner.js';

test('isDesiredSettingResponse', t => {
  t.true(isDesiredSettingResponse('BROwse ModE', ['Browse mode']), 'handles casing');

  t.true(isDesiredSettingResponse('quick nav on', ['Quick nav on', 'All quick nav on']));

  t.false(isDesiredSettingResponse('quick nav', ['Quick nav on', 'All quick nav on']));
});

/**
 * Create a runner for a simulated VoiceOver in which every key command toggles
 * one setting and announces the new state.
 *
 * @param {object} options
 * @param {string} options.label
 * @param {boolean} options.startsOn
 */
const createVoiceOverRunner = ({ label, startsOn }) => {
  const state = { isOn: startsOn };
  /** @type {string[]} */
  const speech = [];
  /** @type {(value?: any) => void} */
  let wake = () => {};
  /** @type {any} */
  const atDriver = {
    getCapabilities: async () => ({ atName: 'VoiceOver', atVersion: '0', platformName: 'mac' }),
    async sendKeys() {
      state.isOn = !state.isOn;
      speech.push(`${label} ${state.isOn ? 'on' : 'off'}`);
      wake();
    },
    async *speeches() {
      while (true) {
        while (speech.length) yield speech.shift();
        await new Promise(resolve => (wake = resolve));
      }
    },
  };
  /** @type {any} */
  const browserDriver = {
    getCapabilities: async () => ({ browserName: 'Safari', browserVersion: '0' }),
  };
  /** @type {any} */
  const timesOption = { modeSwitch: 20 };
  const runner = new DriverTestRunner({
    baseUrl: new URL('http://localhost'),
    log: async () => {},
    browserDriver,
    atDriver,
    timesOption,
  });
  return { runner, state };
};

for (const { setting, label, expected } of [
  { setting: 'quickNavOn', label: 'Quick nav', expected: true },
  { setting: 'quickNavOff', label: 'Quick nav', expected: false },
  { setting: 'arrowQuickKeyNavOn', label: 'Quick nav', expected: true },
  { setting: 'arrowQuickKeyNavOff', label: 'Quick nav', expected: false },
  { setting: 'singleQuickKeyNavOn', label: 'single-key quick nav', expected: true },
  { setting: 'singleQuickKeyNavOff', label: 'single-key quick nav', expected: false },
]) {
  for (const startsOn of [true, false]) {
    test(`ensureSettings: VoiceOver "${setting}" when it starts ${
      startsOn ? 'on' : 'off'
    }`, async t => {
      const { runner, state } = createVoiceOverRunner({ label, startsOn });
      await runner.ensureSettings(setting);
      t.is(state.isOn, expected);
    });
  }
}
