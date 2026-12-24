"""Run after npm run build with Playwright. Only local ephemeral accounts are used."""
import json, os, tempfile, time, urllib.request, subprocess, contextlib
from playwright.sync_api import sync_playwright
from pathlib import Path

@contextlib.contextmanager
def process(*args, **extra):
    p=subprocess.Popen(['node',*args],env={**os.environ,**extra},stdout=subprocess.DEVNULL)
    try:
        yield
    finally:
        p.terminate()
        p.wait(timeout=15)

def ready(url):
    for _ in range(180):
        try:
            with urllib.request.urlopen(url, timeout=3) as r:
                return r.read()
        except OSError:
            time.sleep(.5)
    raise RuntimeError(url)

def request(payload):
    if payload['method']=='eth_requestAccounts':
        payload['method']='eth_accounts'
    if payload['method']=='personal_sign':
        payload['method']='eth_sign'
        payload['params']=payload['params'][::-1]
    if payload['method'] not in ['eth_sign','eth_accounts','eth_blockNumber','eth_sendTransaction','eth_estimateGas','eth_getTransactionReceipt','eth_getTransactionByHash','eth_getCode','eth_chainId','eth_getBalance','eth_call','eth_getBlockByNumber','eth_getTransactionCount','eth_gasPrice','eth_maxPriorityFeePerGas']:
        raise ValueError(payload['method'])
    req=urllib.request.Request('http://127.0.0.1:38601',data=json.dumps(dict(payload,jsonrpc='2.0',id=1)).encode(),headers={'Content-Type':'application/json'})
    response=json.load(urllib.request.urlopen(req))
    if 'error' in response:
        raise ValueError(response['error']['message'])
    return response['result']

with tempfile.TemporaryDirectory() as temp,process('node_modules/ganache/dist/node/cli.js','--server.host','127.0.0.1','--server.port','38601','--chain.chainId','1337'),process('src/setup.js'),sync_playwright() as pw:
    ready('http://127.0.0.1:3690/artifact')
    browser=pw.chromium.launch(executable_path=os.getenv('CHROME_BIN') or None)
    page=browser.new_page()
    page.expose_function('requestWallet',request)
    page.add_init_script("window.ethereum={request:arg=>window.requestWallet(arg)}")
    page.goto('http://127.0.0.1:3690')
    page.fill('#chain','1234')
    page.click('#connect')
    page.get_by_text('Check the test chain ID',exact=False).wait_for()
    page.fill('#chain','1337')
    page.click('#connect')
    page.check('#confirm')
    page.click('#deploy')
    try:
        page.locator('#result').wait_for(timeout=45000)
    except Exception:
        print(page.locator('#status').inner_text())
        raise
    settings=page.locator('#settings').inner_text()
    assert json.loads(settings)['chainId']==1337
    print('Wallet deployment confirmed',settings,flush=True)
    with process('src/server.js',RPC_URL='http://127.0.0.1:38601',PORT='38602',HOST='127.0.0.1',DATA_DIR=temp,DEPLOYMENT_JSON=settings):
        root='http://127.0.0.1:38602'
        assert json.loads(ready(root+'/healthz'))['mode']=='network'
        page.goto(root)
        page.get_by_label('Switch account').click()
        page.get_by_text('Enroll participant',exact=True).first.click()
        page.fill('[name=org]','Test Manufacturer')
        page.fill('[name=address]',request({'method':'eth_accounts','params':[]})[1])
        page.get_by_text('Enroll on chain',exact=True).click()
        page.locator('.event').first.click(timeout=35000)
        page.get_by_text('Receipt confirmed',exact=False).wait_for()
        with page.expect_download() as item:
            page.get_by_text('Download receipt details').click()
        receipt=json.loads(Path(item.value.path()).read_text())
        assert receipt['event']=='Enrolled'
        assert receipt['record']['org']=='Test Manufacturer'
        print('Network wallet enrollment and receipt export passed')
    browser.close()
