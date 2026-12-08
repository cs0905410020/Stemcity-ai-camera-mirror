"""Original, local, transparent SVG preview assets. CC0; no photos or models."""
import sys
from pathlib import Path
from sqlalchemy import select

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from app.database.base import SessionLocal
from app.models.entities import Hairstyle,GroomingItem,Eyewear,Accessory,AssetVariant
from app.schemas.assets import AssetResponse

HAIR={'Men':['Short hair','Side part','Quiff','Pompadour','Curly hair','Buzz cut','Medium-length hair','Long hair'],
      'Women':['Straight hair','Wavy hair','Curly hair','Bob cut','Pixie cut','Shoulder-length hair','Long hair','Ponytail','Bun']}
BEARDS=['Light stubble','Heavy stubble','Short beard','Full beard','French beard','Goatee','Corporate beard','Chin strap']
MOUSTACHES=['Classic','Chevron','Pencil','Handlebar','Thick moustache']
EYEWEAR=['Rectangular glasses','Round glasses','Square glasses','Aviator','Wayfarer','Cat-eye','Rimless','Half-rim','Sports eyewear','Sunglasses']
ACCESSORIES=['Earrings','Necklaces','Caps','Hats','Hairbands','Ties','Bow ties']
COLORS=['#17191c','#35231b','#805535','#d4ad65','#999a9b','#68283d','#94482c']


def svg(body):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><defs><linearGradient id="shade"><stop stop-color="#7a7a7a"/><stop offset=".3" stop-color="#f3f3f3"/><stop offset=".6" stop-color="#999"/><stop offset="1" stop-color="#ddd"/></linearGradient><pattern id="strands" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M3 0q-6 6 0 12" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="2"/></pattern></defs>{body}</svg>'''


def hair(style,index):
    long=any(word in style for word in ['Long','Straight','Wavy','Shoulder','Ponytail','Medium'])
    crown=f'M65 270Q35 {75-index%3*12} 190 62Q340 {20+index%4*12} 447 180L450 275Q405 205 355 200Q260 {245-index%4*18} 176 178Q110 210 65 270Z'
    if style=='Buzz cut': crown='M60 250Q35 55 256 60Q475 55 452 250L420 230Q420 103 256 105Q95 103 92 230Z'
    if style in ['Bun','Ponytail']: crown+=' M190 60A70 55 0 1 1 330 60Z'
    if 'Curly' in style:
        crown=' '.join(f'M{x-35} {y}a45 48 0 1 0 90 0a45 48 0 1 0 -90 0' for x,y in [(80,190),(130,120),(200,85),(280,80),(350,115),(410,180)])
    foreground=f'<path d="{crown}" fill="url(#shade)"/><path d="{crown}" fill="url(#strands)"/>'
    background=''
    if long or style=='Bob cut':
        length=490 if long else 385
        path=f'M70 170Q5 250 45 {length}L155 {length}Q85 300 145 155Z M442 170Q507 250 467 {length}L357 {length}Q427 300 367 155Z'
        background=f'<path d="{path}" fill="url(#shade)"/><path d="{path}" fill="url(#strands)"/>'
    return foreground,background


def beard(style):
    if 'stubble' in style:
        opacity='.40' if style.startswith('Light') else '.75'
        return f'<path d="M55 85L125 165Q255 335 387 165L457 85L425 330Q256 530 87 330Z" fill="url(#shade)" opacity="{opacity}"/><path d="M80 120Q256 510 432 120" fill="none" stroke="url(#strands)" stroke-width="45"/>'
    if style=='Goatee': path='M170 245Q256 290 342 245L330 410Q256 480 182 410Z'
    elif style=='French beard': path='M140 180Q256 100 372 180L350 230Q256 190 162 230Z M170 265Q256 315 342 265L325 420Q256 480 187 420Z'
    elif style=='Chin strap': path='M50 90L90 90L130 330Q256 445 382 330L422 90L462 90L425 360Q256 520 87 360Z'
    else: path='M48 65L95 75L133 165Q256 255 379 165L417 75L464 65L425 340Q256 520 87 340Z'
    return f'<path d="{path}" fill="url(#shade)"/><path d="{path}" fill="url(#strands)"/>'


def moustache(style):
    height=250 if style=='Pencil' else 330
    path=f'M55 285Q120 130 235 190L256 220L277 190Q392 130 457 285Q350 {height} 256 255Q160 {height} 55 285Z'
    if style=='Handlebar': path+=' M55 280Q0 180 60 145Q30 220 95 255Z M457 280Q512 180 452 145Q482 220 417 255Z'
    return f'<path d="{path}" fill="url(#shade)"/><path d="{path}" fill="url(#strands)"/>'


def eyewear(style):
    if style in ['Round glasses','Aviator']:
        shapes='<ellipse cx="135" cy="260" rx="98" ry="95"/><ellipse cx="377" cy="260" rx="98" ry="95"/>'
    elif style=='Cat-eye':
        shapes='<path d="M30 160L225 205L220 320Q80 380 45 280Z"/><path d="M482 160L287 205L292 320Q432 380 467 280Z"/>'
    else:
        radius=5 if style=='Square glasses' else 35
        shapes=f'<rect x="35" y="180" width="195" height="160" rx="{radius}"/><rect x="282" y="180" width="195" height="160" rx="{radius}"/>'
    frame=f'<g fill="none" stroke="url(#shade)" stroke-width="{4 if style=="Rimless" else 13}">{shapes}<path d="M230 240Q256 210 282 240M5 205L35 220M477 220L507 205"/></g>'
    if style=='Half-rim': frame=f'<g fill="none" stroke="url(#shade)" stroke-width="12"><path d="M35 250V180H230V250M282 250V180H477V250M230 210Q256 190 282 210"/></g>'
    lens=f'<g fill="#fff" stroke="none">{shapes}</g>'
    return frame,lens


def accessory(style):
    if style=='Earrings': return '<g fill="none" stroke="url(#shade)" stroke-width="20"><ellipse cx="256" cy="280" rx="92" ry="150"/><circle cx="256" cy="95" r="25"/></g>'
    if style=='Necklaces': return '<path d="M35 80Q256 510 477 80" fill="none" stroke="url(#shade)" stroke-width="14"/><path d="M256 315L295 370L256 430L217 370Z" fill="url(#shade)"/>'
    if style=='Caps': return '<path d="M50 315Q30 70 256 70Q482 70 462 315Z M30 315Q290 200 500 345Q290 410 30 315Z" fill="url(#shade)"/>'
    if style=='Hats': return '<path d="M125 300L145 70Q256 20 367 70L387 300Z M20 300Q256 245 492 300L485 350Q256 420 27 350Z" fill="url(#shade)"/>'
    if style=='Hairbands': return '<path d="M60 395Q5 40 256 45Q507 40 452 395" fill="none" stroke="url(#shade)" stroke-width="50"/>'
    if style=='Ties': return '<path d="M190 35L322 35L290 130L340 420L256 495L172 420L222 130Z" fill="url(#shade)"/><path d="M190 35L290 130M322 35L222 130" stroke="#888" stroke-width="8"/>'
    return '<path d="M20 100L225 205L225 307L20 412Z M492 100L287 205L287 307L492 412Z" fill="url(#shade)"/><rect x="215" y="185" width="82" height="142" rx="20" fill="url(#shade)"/>'


def seed():
    target=ROOT/'assets'/'face'; target.mkdir(parents=True,exist_ok=True)
    models={'hairstyles':Hairstyle,'grooming':GroomingItem,'eyewear':Eyewear,'accessories':Accessory}
    entries=[]
    for category,styles in HAIR.items():
        for style in styles: entries.append(('hairstyles',category,style,'hair',75,'hair'))
    for style in BEARDS: entries.append(('grooming','Beard',style,'beard',40,'beard'))
    for style in MOUSTACHES: entries.append(('grooming','Moustache',style,'moustache',45,'moustache'))
    for style in EYEWEAR: entries.append(('eyewear','Sunglasses' if style=='Sunglasses' else 'Eyeglasses',style,'eyewear',50,'eyewear'))
    for style,slot,anchor,order in zip(ACCESSORIES,['earrings','necklace','headwear','headwear','hairband','tie','bowtie'],['ears','neck','head','head','head','tie','bowtie'],[60,30,80,80,80,32,32]):
        entries.append(('accessories',style,style,slot,order,anchor))
    with SessionLocal() as db:
        for index,(kind,category,name,slot,order,anchor) in enumerate(entries):
            slug=f'{kind}-{category}-{name}'.lower().replace(' ','-')
            body,back,lens='','',''
            if kind=='hairstyles': body,back=hair(name,index)
            elif kind=='grooming': body=beard(name) if category=='Beard' else moustache(name)
            elif kind=='eyewear': body,lens=eyewear(name)
            else: body=accessory(name)
            def write(suffix,content):
                if not content: return ''
                filename=f'{slug}{suffix}.svg'; (target/filename).write_text(svg(content),encoding='utf-8')
                return f'/assets/face/{filename}'
            path=write('',body); back_path=write('-back',back); lens_path=write('-lens',lens)
            if db.scalar(select(models[kind]).where(models[kind].asset_path==path)): continue
            values=dict(name=name,category=category,subcategory=name,asset_path=path,thumbnail_path=path,
                foreground_path=path,background_path=back_path,color_mask_path='',
                anchor_config={'target':anchor,'origin':{'x':0,'y':0},'extent':{'x':1,'y':1},'minimum_confidence':.6},
                transform_config={'width':1,'height':1,'offset':{'x':0,'y':0},'rotation':0,'perspective':kind=='eyewear'},
                rendering_config={'slot':slot,'order':order,'background_order':5,'occlusion':'person-cutout' if back_path else 'none','lens_path':lens_path,'max_yaw':55,'max_pitch':45},
                colors=COLORS,active=True,sort_order=index)
            # Validate authored metadata before it enters the catalogue.
            from datetime import datetime,timezone
            AssetResponse(**values,id=1,kind=kind,created_at=datetime.now(timezone.utc),updated_at=datetime.now(timezone.utc))
            item=models[kind](**values); db.add(item); db.flush()
            db.add(AssetVariant(kind=kind,item_id=item.id,name='Tintable original',properties={'license':'CC0-1.0','recolor':'luminance','lens_path':lens_path}))
        db.commit()
    print(f'Generated {len(entries)} original SVG items; seed is idempotent.')


if __name__=='__main__': seed()
