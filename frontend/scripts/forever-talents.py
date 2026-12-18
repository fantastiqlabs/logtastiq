"""Generate the Forever talent catalogue from Wago DB2 CSV exports and wowdev community-listfile."""
import csv
import json
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

BUILD = '1.60.1.71542'
ROOT = Path(__file__).resolve().parents[1]
CACHE = Path(sys.argv[1])  # Directory for raw downloads, outside the repository
CACHE.mkdir(exist_ok=True)
CLASSES = {
    '1082': ('Shaman', ['Elemental', 'Enhancement', 'Restoration']),
    '1089': ('Druid', ['Balance', 'Feral Combat', 'Restoration']),
    '1091': ('Hunter', ['Beast Mastery', 'Marksmanship', 'Survival']),
    '1100': ('Paladin', ['Holy', 'Protection', 'Retribution']),
    '1111': ('Rogue', ['Assassination', 'Combat', 'Subtlety']),
    '1112': ('Mage', ['Arcane', 'Fire', 'Frost']),
    '1114': ('Priest', ['Discipline', 'Holy', 'Shadow']),
    '1116': ('Warlock', ['Affliction', 'Demonology', 'Destruction']),
    '1117': ('Warrior', ['Arms', 'Fury', 'Protection']),
}


def download(path, url):
    if not path.exists():
        data = subprocess.check_output(['curl', '-fsSL', '--max-time', '90', '--retry', '2', url])
        if path.suffix == '.jpg' and not data.startswith(b'\xff\xd8'):
            raise ValueError(url)
        path.write_bytes(data)
    return path


def table(name, key='ID'):
    path = download(CACHE / name, f'https://wago.tools/db2/{name}/csv?build={BUILD}')
    with path.open(encoding='utf-8-sig') as f:
        return {r[key]: r for r in csv.DictReader(f)}


listing = download(CACHE / 'icons.csv', 'https://github.com/wowdev/wow-listfile/releases/latest/download/community-listfile.csv')
with listing.open() as f:
    icons = {k: Path(v).stem.lower() for k, v in csv.reader(f, delimiter=';')
             if v.lower().startswith('interface/icons/') and v.lower().endswith('.blp')}
nodes, entries = table('TraitNode'), table('TraitNodeEntry')
definitions, names, misc = table('TraitDefinition'), table('SpellName'), table('SpellMisc', 'SpellID')
catalog = {job: dict(branches=branches, nodes=[], edges=[]) for job, branches in CLASSES.values()}
positions = {}
for link in table('TraitNodeXTraitNodeEntry').values():
    key = link['TraitNodeID']
    node = nodes[key]
    if node['TraitTreeID'] not in CLASSES:
        continue
    job, _ = CLASSES[node['TraitTreeID']]
    entry = entries[link['TraitNodeEntryID']]
    definition = definitions[entry['TraitDefinitionID']]
    spell = definition['SpellID']
    x, y = int(node['PosX']), int(node['PosY'])
    tree = x // 4000
    col, row = round((x - [1020, 5020, 9080][tree]) / 600), round((y - 2130) / 600)
    assert 0 <= col < 4 and 0 <= row < 7 and key not in positions
    positions[key] = (job, tree, row, col, int(entry['ID']))
    catalog[job]['nodes'].append(dict(id=int(entry['ID']), tree=tree, col=col, row=row,
                                      max=int(entry['MaxRanks']), icon=icons[misc[spell]['SpellIconFileDataID']],
                                      name=definition['OverrideName_lang'] or names[spell]['Name_lang']))
for edge in table('TraitEdge').values():
    a, b = positions.get(edge['LeftTraitNodeID']), positions.get(edge['RightTraitNodeID'])
    if a and b and edge['Type'] != '0':
        assert a[:2] == b[:2]
        if a[2] > b[2]:  # Bestial Wrath links back to Intimidation
            a, b = b, a
        catalog[a[0]]['edges'].append([a[-1], b[-1]])

assets = ROOT / 'public' / 'forever-talents'
assets.mkdir(parents=True, exist_ok=True)


def fetch_icon(icon):
    download(assets / f'{icon}.jpg', f'https://wow.zamimg.com/images/wow/icons/large/{icon}.jpg')


with ThreadPoolExecutor(6) as pool:
    list(pool.map(fetch_icon, sorted({n['icon'] for c in catalog.values() for n in c['nodes']})))
(ROOT / 'src' / 'forever-talents.json').write_text(json.dumps(dict(build=BUILD, classes=catalog), indent=2) + '\n')
