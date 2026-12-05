"""Import the six newly earned MVP card illustrations from the pinned RO archive."""
import hashlib
import json
import urllib.parse

import import_card_art as assets

SOURCES = {
    'baphomet': (4147, '바포메트카드.bmp', '180cb2ab2f59ab20c1939d252a0e57f4fcce65f3'),
    'drake': (4137, '드레이크카드.bmp', '2c08c8cee19a677f7f6b5a1a046327bff8b6a03e'),
    'eremesMvp': (4359, '어쌔신크로스카드.bmp', 'ecf667db0157d7c502bb93a915b047206b1846dd'),
    'gloomUnderNight': (4408, '글룸언더나이트카드.bmp', '78e5738d93c2b5b401d994d31d91c182b3e6f38f'),
    'ifrit': (4430, '이프리트카드.bmp', '4d71e89356db5a4359b7b37d5bc604444272246f'),
    'thanatos': (4399, '타나토스의기억카드.bmp', '858a18d86f11855dc38cf988b63295412741b702'),
}

def write(path, obj, pretty=False):
    path.write_bytes((json.dumps(obj, ensure_ascii=False, **({'indent': 2} if pretty else {'separators': (',', ':')})) + ('\n' if pretty else '')).encode('utf-8'))

def main():
    man = json.loads(assets.MANIFEST.read_text(encoding='utf-8'))
    source_path = assets.ROOT / 'scripts/roster-card-sources.json'
    mapping = json.loads(source_path.read_text(encoding='utf-8'))
    new = []
    for key, (ro_id, korean, blob) in SOURCES.items():
        source = assets.fetch_api(f'repos/{assets.REPO}/git/blobs/{blob}', raw=True)
        assert hashlib.sha1(f'blob {len(source)}\0'.encode() + source).hexdigest() == blob, key
        raw_png = assets.convert(source)
        indexed = assets.indexed_png(*assets.read_bmp(source))
        png = indexed if indexed and len(indexed) < len(raw_png) else raw_png
        file = f'{key}.png'
        (assets.DEST/file).write_bytes(png)
        rec = {'id':key, 'roId':ro_id,'file':file,
               'source':f"{assets.UI_DIR}/cardbmp/" + urllib.parse.quote(assets.cp949_latin1(korean).encode('utf-8')),
               'sourceKoreanName':korean,'sourceSha256':hashlib.sha256(source).hexdigest(),
               'sourceBytes':len(source),'pngSha256':hashlib.sha256(png).hexdigest(),'pngBytes':len(png)}
        new.append(rec)
        man['byCardId'][key] = '/assets/card-art/' + file
        mapping[key] = {'roId': ro_id, 'ko': korean, 'dir': 'cardbmp', 'indexed': True}
    man['cards'] = sorted([x for x in man['cards'] if x['id'] not in SOURCES] + new,key=lambda x:x['id'])
    write(assets.MANIFEST,man,True)
    write(source_path,mapping,True)
    idx = assets.ROOT/'public/assets/index.json'
    index = json.loads(idx.read_text(encoding='utf-8'))
    index['cardArt'] = man['byCardId']
    write(idx,index)
    assets.verify()
    print('New lossless artwork:',sum(x['pngBytes'] for x in new),'bytes')
if __name__ == '__main__':
    main()
