"""Import only numeric records from SeerAPI's public release, without extracting paths."""
import json, tarfile, hashlib
from pathlib import Path
from datetime import datetime, timezone

root = Path(__file__).resolve().parents[1]
archive = root / 'tmp/offline-source/data.tar.gz'
destination = root / 'data/offline'
destination.mkdir(parents=True, exist_ok=True)
kinds = 'pet pet_skin pet_skin_category element_type_combination skill skill_activation_item soulmark pet_advance mintmark mintmark_class glossary_entry soulmark_tag'.split()
records = {kind: [] for kind in kinds}
counts = {}
expected_ids = {}
with tarfile.open(archive) as source:
    for entry in source:
        parts = entry.name.split('/')
        if not entry.isfile() or parts[0] != 'data' or len(parts) < 3 or parts[1] not in records:
            continue
        if len(parts) == 3 and parts[2] == 'index.json':
            listing = json.load(source.extractfile(entry))
            counts[parts[1]] = listing['count']
            expected_ids[parts[1]] = {item['id'] for item in listing['results']}
        elif len(parts) == 4 and parts[2].isdigit() and parts[3] == 'index.json':
            record = json.load(source.extractfile(entry))
            if 'id' not in record:
                record = record.get('data', {}).get(parts[2])
                if record is None:
                    continue
            assert str(record['id']) == parts[2]
            records[parts[1]].append(record)
for kind, items in records.items():
    items = [item for item in items if item['id'] in expected_ids[kind]]
    assert len(items) == counts[kind] == len({item['id'] for item in items}), kind
    items.sort(key=lambda item: item['id'])
    (destination / f'{kind}.json').write_text(json.dumps(items, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(kind, len(items))
(destination / 'catalog-manifest.json').write_text(json.dumps({
    'downloadedAt': datetime.now(timezone.utc).isoformat(),
    'source': 'https://github.com/SeerAPI/api-data/releases/tag/latest',
    'archiveSha256': hashlib.sha256(archive.read_bytes()).hexdigest(), 'counts': counts
}, ensure_ascii=False, indent=2), encoding='utf-8')
