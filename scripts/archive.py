from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile


root = Path(__file__).resolve().parent.parent
output = root / 'NexaLog_AI_Projet_Supply_Chain.zip'
staging = root / '.verification' / output.name
excluded = {'.git', '.verification', '.pbi', 'node_modules', '__pycache__'}
mandatory = {
    'index.html', 'README.md', 'DEMARRAGE_RAPIDE.md', 'AUDIT_CONFORMITE.md',
    'data/NexaLog_AI_Donnees.xlsx', 'powerbi/NexaLog_AI_PowerBI.pbip', 'powerbi/NexaLog_AI_PowerBI.pbix',
    'agile/Product_Backlog.xlsx', 'tests/rapport_tests.md',
    'presentation/Presentation_NexaLog_AI.pptx',
}


def included(path):
    relative = path.relative_to(root)
    return (
        not excluded.intersection(relative.parts)
        and path != output
        and path.suffix not in {'.tmp', '.validated', '.zip'}
        and path.is_file()
    )


files = sorted((p for p in root.rglob('*') if included(p)), key=lambda p: p.as_posix())
names = {p.relative_to(root).as_posix() for p in files}
if missing := mandatory - names:
    raise SystemExit(f'Livrables absents : {", ".join(sorted(missing))}')

staging.parent.mkdir(exist_ok=True)
with ZipFile(staging, 'w', ZIP_DEFLATED, compresslevel=6) as archive:
    for file in files:
        archive.write(file, f'NexaLog_AI/{file.relative_to(root).as_posix()}')
with ZipFile(staging) as archive:
    if archive.testzip() is not None or len(archive.namelist()) != len(files):
        raise SystemExit('Le contrôle de lecture et CRC de l’archive a échoué.')
staging.replace(output)
print(f'{output.name} · {len(files)} fichiers · {output.stat().st_size:,} octets')
