"""Package the checked static directory, with index.html at archive root."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import subprocess
root=Path(__file__).resolve().parents[1]
subprocess.run(['node','scripts/release-check.mjs'],cwd=root,check=True)
output=root/'dist'/'TON-DeFi-Believers-v3.zip'
output.parent.mkdir(exist_ok=True)
with ZipFile(output,'w',ZIP_DEFLATED) as archive:
    for file in sorted((root/'RESISTANCE_UPLOAD').rglob('*')):
        if file.is_file():archive.write(file,file.relative_to(root/'RESISTANCE_UPLOAD'))
with ZipFile(output) as archive:
    assert 'index.html' in archive.namelist()
    assert archive.testzip() is None
print(f'{output.name}: {output.stat().st_size} bytes; index.html at root; CRC OK')
