"""Smoke test the web shell against a real WASM runtime in a fresh profile."""
import os
import sys

from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8080/'
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.environ.get('TEST_BROWSER'),
        args=['--enable-unsafe-swiftshader'],
    )
    page = browser.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(url)

    def wait_ready():
        page.wait_for_function('window.Module?._xp_time?.() > 0 && document.querySelector("#loading-panel").hidden')

    def menu(name, action):
        page.click(f'[data-menu="{name}"] .menu-trigger')
        page.click(f'[data-action="{action}"]')

    wait_ready()
    assert not page.is_visible('.control-strip')
    assert not page.locator('kbd, #status-copy').count()
    menu('options', 'volume')
    ticks = page.evaluate('Module._xp_time()')
    for key, level in [('master', '70'), ('music', '0'), ('effects', '40')]:
        page.fill('#volume-' + key, level)
        assert page.inner_text(f'output[for="volume-{key}"]') == level + '%'
    page.click('#preview-sound')
    assert page.evaluate('Module._xp_time()') == ticks
    page.click('#confirm')
    page.wait_for_function('t => Module._xp_time() > t', arg=ticks)
    menu('options', 'volume')
    page.click('#extra')
    assert page.input_value('#volume-master') == '100'
    page.keyboard.press('Escape')
    page.wait_for_selector('dialog[open]', state='hidden')
    menu('game', 'launch-ball')
    page.wait_for_function('Module._xp_speed() > 25')
    menu('game', 'pause')
    assert page.evaluate('Module._xp_state() & 1')
    ticks = page.evaluate('Module._xp_time()')
    menu('game', 'high-scores')
    assert page.locator('.scores tbody tr').count() == 5
    page.click('#confirm')
    assert page.evaluate('Module._xp_time()') == ticks
    page.keyboard.press('F3')
    page.wait_for_function('t => Module._xp_time() > t', arg=ticks)

    for action, bit, shortcut in [('sound', 2, 'F5'), ('music', 4, 'F6')]:
        before = page.evaluate('Module._xp_state()')
        menu('options', action)
        assert page.evaluate('Module._xp_state()') == before ^ bit
        page.keyboard.press(shortcut)
        assert page.evaluate('Module._xp_state()') == before

    menu('options', 'players')
    page.check('input[value="3"]')
    page.click('#confirm')
    page.wait_for_function('Module._xp_players() === 3')
    menu('game', 'demo')
    assert page.evaluate('Module._xp_state() & 8')
    assert page.is_disabled('[data-action="launch-ball"]')
    page.keyboard.press('F2')
    assert not page.evaluate('Module._xp_state() & 8')

    # Drive the same notification sent by the game at the end of a qualifying round.
    page.evaluate('Module.onNewScore(1200, "Player 1")')
    page.fill('#score-name', '玩家一')
    page.click('#confirm')
    page.reload()
    wait_ready()
    assert page.evaluate('Module._xp_players()') == 3
    assert page.evaluate('Module._xp_best(0)') == 1200
    assert page.evaluate('Module.UTF8ToString(Module._xp_name(0))') == '玩家一'
    menu('options', 'volume')
    assert page.input_value('#volume-master') == '70'
    assert page.input_value('#volume-music') == '0'
    assert page.input_value('#volume-effects') == '40'
    page.click('#cancel')
    assert not errors, errors
    print('Menu tests passed')
    browser.close()
