"""Optional Linux local rehearsal. Requires Playwright, Chromium, OpenSSL, NSS certutil and Node 22.
Only a temporary HOME trusts the disposable loopback certificate. The injected
test wrapper drops a successful local postOnce response before UI processing.
Run without Python optimization so test assertions remain enabled.
"""
from playwright.sync_api import sync_playwright, expect
import tempfile, subprocess as sp, os, json, pathlib
root = pathlib.Path(__file__).resolve().parent
with tempfile.TemporaryDirectory() as d, sync_playwright() as pw:
    os.chdir(d)
    sp.run(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', 'key', '-out', 'cert', '-days', '1', '-subj', '/CN=127.0.0.1', '-addext', 'subjectAltName=IP:127.0.0.1'], stderr=sp.DEVNULL, check=True)
    for folder in ['.pki/nssdb', '.local/share/pki/nssdb']:
        pathlib.Path(folder).mkdir(parents=True)
        sp.run(['certutil', '-N', '-d', 'sql:' + folder, '--empty-password'], check=True)
        sp.run(['certutil', '-A', '-d', 'sql:' + folder, '-n', 'Local rehearsal', '-t', 'C,,', '-i', 'cert'], check=True)
    s = sp.Popen(['node', root / 'group-delivery-fixture.mjs'], stdin=sp.PIPE, stdout=sp.PIPE, text=True)
    try:
        errors = []
        url = s.stdout.readline().strip()
        browser = pw.chromium.launch(executable_path=os.environ.get('QS_CHROMIUM'), env={**os.environ, 'HOME': d, 'XDG_DATA_HOME': d + '/.local/share'})

        def panel(name, w, p=None):
            p = p or browser.new_page(viewport={'width': w, 'height': 820})
            p.set_default_timeout(4000)
            p.on('pageerror', lambda e: errors.append(e))
            if p.url == 'about:blank':
                p.add_init_script("{const original=window.fetch;window.fetch=async(url,options)=>{\n    const response=await original(url,options);\n    if(url.endsWith('/execute') && JSON.parse(options.body).op==='postOnce'){\n      throw new TypeError('Simulated connection interruption');\n    }return response;};}")
            if p.url == 'about:blank':
                p.goto(url)
                p.keyboard.press('Tab')
                expect(p.get_by_role('link', name='Skip to enrollment')).to_be_focused()
                p.keyboard.press('Enter')
                expect(p.get_by_role('main')).to_be_focused()
            p.click('#generate')
            expect(p.locator('#material')).not_to_have_value('')
            print(name, 'material ready', flush=True)
            s.stdin.write(json.dumps(dict(principal=name, material=json.loads(p.input_value('#material')))) + '\n')
            s.stdin.flush()
            p.fill('#receipt', s.stdout.readline().strip())
            p.click('#bind')
            p.wait_for_selector('#participant')
            return p
        a = panel('fictional-alice', 360)
        ax = a.context.new_cdp_session(a)
        def accessible_controls():
            nodes = ax.send('Accessibility.getFullAXTree')['nodes']
            controls = [(node['role']['value'], node.get('name', {}).get('value', ''))
                        for node in nodes if not node['ignored'] and node['role']['value']
                        in ('button', 'textbox', 'checkbox', 'combobox', 'link')]
            assert controls and all(name.strip() for _, name in controls), controls
            return controls
        assert ('button', 'Send') not in accessible_controls()
        a.click('#create')
        a.wait_for_selector('#groups button')
        nav = a.get_by_role('navigation', name='Participant shortcuts')
        nav.get_by_role('link', name='Groups').focus()
        a.keyboard.press('Enter')
        expect(a.locator('#groupsHeading')).to_be_focused()
        a.keyboard.press('Tab')
        expect(a.locator('#groups button')).to_be_focused()
        a.keyboard.press('Enter')
        a.wait_for_selector('#owner')
        expect(a.get_by_role('region', name='Fictional group')).to_be_visible()
        assert a.locator('#title').evaluate('(e)=>e===document.activeElement')
        controls = accessible_controls()
        assert ('button', 'Send') in controls and ('button', 'Leave group') not in controls
        assert ('combobox', 'Fictional recipient') in controls
        assert '…' in a.inner_text('#reference')
        a.focus('#reveal')
        a.keyboard.press('Enter')
        key = a.inner_text('#reference').split(' · ')[1]
        assert len(key) == 36
        a.click('#reveal')
        assert key not in a.inner_text('body')
        a.fill('#body', 'One fictional post')
        a.check('#consent')
        a.click('#send')
        expect(a.locator('#status')).to_contain_text('Delivery uncertain')
        assert not a.is_visible('#conversation')
        assert a.evaluate('localStorage.length+sessionStorage.length') == 0
        a.reload()
        a = panel('fictional-alice', 360, a)
        assert key not in a.inner_text('body')
        a.click('#participant details summary')
        expect(a.locator('#history')).to_contain_text(key[-8:])
        a.fill('#lookup', key)
        a.click('#recover')
        expect(a.locator('#status')).to_contain_text('Delivery confirmed')
        assert a.locator('#status').evaluate('(e)=>e===document.activeElement')
        a.click('#groups button')
        a.wait_for_selector('#messages article')
        assert a.locator('#messages article').count() == 1
        assert a.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert ('button', 'Withdraw · message 1 on this page') in accessible_controls()
        a.focus('#close')
        a.keyboard.press('Enter')
        expect(a.locator('#status')).to_be_focused()
        expect(a.locator('#conversation')).to_be_hidden()
        closed = accessible_controls()
        assert ('button', 'Send') not in closed and ('button', 'Invite') not in closed
        assert not errors
        print('PASS Chromium accessibility tree, interrupted browser response, masked history after reload, keyboard, exact reference, one message')
        browser.close()
    finally:
        s.stdin.close()
        s.wait(timeout=5)
