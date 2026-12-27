"""Offline regression checks for the two regional snapshots."""
import copy
import json
import os
import tempfile
from pathlib import Path
from unittest.mock import patch

from peak import sync_peak


def run():
    snapshot = json.loads(Path('data/offline/peak-rules.json').read_bytes())
    ids = {i for region in snapshot.values() for row in region.values()
           for group in row['groups'].values() for i in group}
    with tempfile.TemporaryDirectory() as folder, patch.dict(os.environ):
        os.environ.pop('GITHUB_OUTPUT', None)
        os.environ.pop('PEAK_SHA', None)
        base = Path(folder)
        path = base/'peak-rules.json'
        path.write_text(json.dumps(snapshot))
        (base/'pet.json').write_text(json.dumps([dict(id=i) for i in ids]))
        rows = copy.deepcopy(snapshot)
        def source(region, platform):
            modes = copy.deepcopy(rows[region])
            if platform == 'Android':
                modes['expert']['groups']['ban'].pop()
            return dict(version='99991231120000', digest='fixture', modes=modes)
        tw = rows['tw']
        pools = tw['competitive']['groups']
        pools['ban2'].append(pools['ban3'].pop())
        points = tw['master']['groups']
        points['35'].append(points['20'].pop())
        cn = rows['cn']
        cn['competitive']['groups']['ban'].append(-1)
        cn['master']['period'] -= 1
        log = []
        candidate = sync_peak(base, log.append, source=source)
        assert json.loads(path.read_bytes()) == snapshot
        assert candidate['cn'] == snapshot['cn']
        assert candidate['tw']['expert'] == snapshot['tw']['expert']
        assert candidate['tw']['competitive']['groups'] == pools
        assert candidate['tw']['master']['groups'] == points
        assert any('20點 → 35點' in x for x in log)
        assert any('限3 → 限2' in x for x in log)
        os.environ['PEAK_SHA'] = 'stale'
        try:
            sync_peak(base, log.append, True, source)
        except ValueError as e:
            assert '候選' in str(e)
        else:
            raise AssertionError('stale check accepted')
        del os.environ['PEAK_SHA']
        sync_peak(base, log.append, True, source)
        assert json.loads(path.read_bytes()) == candidate
        pools['ban'].append(pools['ban2'][0])
        points['30'] = points.pop('35')
        assert sync_peak(base, log.append, True, source) == candidate
        pools['ban'] = []
        def unavailable(*args):
            raise TimeoutError()
        assert sync_peak(base, log.append, True, source) == candidate
        assert sync_peak(base, log.append, True, unavailable) == candidate
    print('Peak rule regression tests passed')


if __name__ == '__main__':
    run()

