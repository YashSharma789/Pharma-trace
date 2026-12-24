# Optional end-to-end replay. Run against a newly seeded local demo.
from playwright.sync_api import sync_playwright
import os, tempfile
from pathlib import Path
cache = tempfile.TemporaryDirectory()
png = Path(cache.name) / 'sample.png'
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN') or None)
    p = b.new_page(viewport={'width': 1280, 'height': 770}, accept_downloads=True)
    p.set_default_timeout(14000)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))

    def btn(name):
        return p.get_by_role('button', name=name, exact=True)

    def click(name):
        btn(name).click()

    def text(t):
        return p.get_by_text(t, exact=True).first

    def snap(n):
        assert not errors, errors
        print('Browser checkpoint', n, flush=True)

    def close():
        click('Close')

    def switch(name):
        click('Switch account')
        p.locator('dialog button.choice').filter(has_text=name).click()

    def shipment(name):
        click('Transfers')
        p.locator('.shipment').filter(has_text='PT-801').get_by_role('button', name=name).click()

    def accepted():
        p.locator('dialog .check input').check()
        click('Accept custody')
        p.locator('dialog').wait_for(state='hidden')

    def selectfive():
        for k in range(5):
            p.locator('dialog .checks input').nth(k).check()

    def fill(field, value):
        p.locator('[name="' + field + '"]').fill(value)

    def go():
        p.goto('http://127.0.0.1:3000/')
        text('My production').wait_for()
        p.evaluate('document.fonts.ready')
        snap(1)
        click('Register batch')
        fill('product', 'Lumera 50 mg')
        fill('id', 'PT-801')
        fill('expires', '2029-05-31')
        snap(2)
        click('Register on chain')
        text('Serialized packs · 10').wait_for()
        snap(3)
        p.get_by_title('QR label').first.click()
        p.locator('.labels img').first.wait_for()
        snap(4)
        with p.expect_download() as d:
            p.locator('dialog a').click()
        d.value.save_as(png)
        close()
        p.locator('.tr').filter(has_text='PT-801').click()
        click('Labels')
        p.locator('.printOnly img').last.wait_for(state='attached')
        assert p.locator('.printOnly img').count() == 10
        p.emulate_media(media='print')
        assert p.locator('.printOnly').is_visible()
        p.emulate_media(media='screen')
        close()
        p.locator('.tr').filter(has_text='PT-801').click()
        click('Transfer packs')
        selectfive()
        snap(5)
        click('Offer transfer')
        p.locator('dialog').wait_for(state='hidden')
        click('Transfers')
        snap(6)
        click('Switch account')
        snap(7)
        p.locator('dialog button.choice').filter(has_text='Atlas').click()
        shipment('Review receipt')
        snap(8)
        accepted()
        snap(9)
        click('Inventory')
        p.locator('.tr').filter(has_text='PT-801').click()
        click('Transfer packs')
        click('Select all')
        snap(10)
        click('Offer transfer')
        p.locator('dialog').wait_for(state='hidden')
        switch('Harbor')
        shipment('Review receipt')
        snap(11)
        accepted()
        click('Overview')
        click('Scan or enter ID')
        snap(12)
        p.locator('[type=file]').set_input_files(png)
        text('Registered on chain').wait_for()
        assert 'Harbor Pharmacy' in p.locator('dialog').inner_text()
        snap(13)
        p.locator('dialog .event').first.click()
        snap(14)
        close()
        click('Scan or enter ID')
        p.get_by_placeholder('MS-411-001').fill('UNKNOWN-001')
        click('Verify pack')
        text('Unknown identifier').wait_for()
        snap(15)
        click('Report issue')
        p.locator('dialog select').select_option(label='Possible code copy')
        snap(16)
        click('Submit report')
        p.locator('dialog').wait_for(state='hidden')
        switch('Registry admin')
        p.get_by_title('Reports and scan alerts').click()
        text('Reports & scan alerts').wait_for()
        snap(17)
        close()
        switch('MediSure')
        click('Recalls')
        click('Recall batch')
        fill('reason', 'Seal defect reported during inspection')
        p.locator('dialog .check input').check()
        snap(18)
        click('Confirm recall')
        p.locator('dialog').wait_for(state='hidden')
        snap(19)
        click('Verify pack')
        p.locator('[type=file]').set_input_files(png)
        p.locator('dialog .warning b').filter(has_text='Batch recalled').wait_for()
        snap(20)
        close()
        click('Activity')
        p.locator('.tools input').fill('PT-801')
        snap(21)
        p.locator('.event').first.click()
        snap(22)
        close()
        click('Overview')
        snap(23)
        p.set_viewport_size({'width': 390, 'height': 844})
        p.goto('http://127.0.0.1:3000/#verify/PT-801-001')
        p.locator('dialog .warning b').filter(has_text='Batch recalled').wait_for()
        click('Recheck')
        p.get_by_text('Review repeated scans', exact=False).wait_for()
        assert p.evaluate('document.documentElement.scrollWidth') <= 390
        assert not errors, errors
        print('Browser journey passed.', flush=True)
    try:
        go()
    except Exception:
        print('errors', errors, p.locator('body').inner_text()[-830:], flush=True)
        raise
    finally:
        b.close()
