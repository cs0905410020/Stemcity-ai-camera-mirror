from pathlib import Path
import re
import xml.etree.ElementTree as ET
from fastapi import HTTPException
from fastapi.staticfiles import StaticFiles
from PIL import Image


class SafeAssetFiles(StaticFiles):
    """Read-only local media. No uploads, external SVG references or active SVG."""
    async def get_response(self,path,scope):
        suffix=Path(path).suffix.lower()
        if suffix not in {'.png','.webp','.svg'}:
            if path!='LICENSE.txt':
                raise HTTPException(404,'Asset not found')
        full,stat=self.lookup_path(path)
        if stat is not None:
            if stat.st_size>2*1024*1024:
                raise HTTPException(413,'Asset exceeds 2 MB limit')
            if suffix=='.svg':
                raw=Path(full).read_text(encoding='utf-8')
                # All supported SVG assets are passive, self-contained vector art.
                if re.search(r'<\s*(script|foreignObject|image|use)\b|\bon[a-z]+\s*=|\b(?:href|src)\s*=|<!DOCTYPE|<!ENTITY|url\(\s*[\'"]?(?!#)',raw,re.I):
                    raise HTTPException(415,'SVG contains unsupported active or external content')
                try:
                    root=ET.fromstring(raw)
                    dimensions=[float(root.attrib[key].removesuffix('px')) for key in ['width','height']]
                    if any(not 0<dimension<=2048 for dimension in dimensions):
                        raise ValueError('Invalid dimensions')
                except (ET.ParseError,KeyError,ValueError):
                    raise HTTPException(415,'SVG requires explicit dimensions up to 2048px')
            elif suffix in {'.png','.webp'}:
                try:
                    with Image.open(full) as image:
                        if max(image.size)>2048:
                            raise HTTPException(413,'Asset dimensions exceed 2048px')
                except (OSError,ValueError,Image.DecompressionBombError):
                    raise HTTPException(415,'Invalid asset image')
        response=await super().get_response(path,scope)
        response.headers['X-Content-Type-Options']='nosniff'
        response.headers['Content-Security-Policy']="default-src 'none'; style-src 'unsafe-inline'; sandbox"
        return response
