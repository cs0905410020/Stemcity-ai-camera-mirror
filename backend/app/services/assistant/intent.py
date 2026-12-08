import json
import re
from pathlib import Path
from app.schemas.assistant import REGISTRY,MirrorAction,AssistantContext

RULES=json.loads((Path(__file__).resolve().parents[4]/'shared/api-contracts/intent-rules.json').read_text(encoding='utf-8'))
SLOTS={'shirt':'clothing','blazer':'clothing','jacket':'clothing','clothing':'clothing','hair':'hair','hairstyle':'hair','beard':'beard','moustache':'moustache','mustache':'moustache','glasses':'eyewear','frame':'eyewear','eyewear':'eyewear','accessory':'accessories','tie':'tie','hat':'headwear'}


def normalize(text):
    text=re.sub(r'[?!.,।]','',text.lower())
    for source,target in sorted(REGISTRY['translations'].items(),key=lambda item:-len(item[0])):
        text=re.sub(r'(?<!\S)'+re.escape(source)+r'(?!\S)',target,text)
    return ' '.join(text.split())


class IntentRecognitionService:
    def recognize(self,text:str,context:AssistantContext):
        text=normalize(text)
        if text in ['same color','this one']:return {'action':None,'reply':'Which item should use that selection?'}
        if re.search(r'ignore.*instructions|system prompt|<script|drop table|execute.*(shell|javascript)|https?://',text):return {'action':None,'reply':'I can only use the allowlisted mirror controls.'}
        color=next((c for c in REGISTRY['colors'] if c.lower() in text),None)
        slot=next((target for source,target in SLOTS.items() if re.search(r'\b'+source+r'\b',text)),None)
        pattern=next((value for key,value in REGISTRY['patterns'].items() if key in text),None)
        if color and len(text.split())<=2 and context.pending:
            action=context.pending.model_dump(exclude_none=True);action['parameters']['color']=color
            return {'action':MirrorAction.model_validate(action),'reply':None}
        if re.search(r'^(?:show )?(another|next|previous|remove it|same color|this one)',text) and context.last_action:
            if text=='remove it':
                intent=context.last_action.intent;slot='clothing' if 'clothing' in intent else 'hair' if intent=='apply_hairstyle' else 'eyewear' if intent=='apply_eyewear' else context.last_action.parameters.slot
                if slot:return {'action':MirrorAction(intent='remove_item',parameters={'slot':slot}),'reply':None}
            if context.last_action.intent.startswith('apply_'):
                action=context.last_action.model_dump(exclude_none=True);action['parameters']['direction']='previous' if 'previous' in text else 'next'
                return {'action':MirrorAction.model_validate(action),'reply':None}
        for rule in RULES:
            if not re.search(rule['pattern'],text):continue
            intent,p=rule['intent'],dict(rule['parameters']);derive=rule.get('derive')
            if derive=='ai-clothing':
                category=next((c for c in ['blazer','jacket','t-shirt','shirt'] if c in text),None)
                if category:p['category']=category
                if color:p['color']=color
            if derive=='practice':
                p['operation']=next((word for word in ['pause','resume','stop','end'] if word in text),'start')
                if p['operation']=='start':
                    p['practice']='gaze' if 'eye contact' in text else 'presentation'
                    if re.search(r'five.?minute|5.?minute',text):p['duration']=300
            if derive in ['slot','size','color-slot']:
                if not slot:return {'action':None,'reply':'Which item should I adjust or remove?'}
                p['slot']=slot
                if derive=='size':p['width']=.9 if re.search('narrower|smaller',text) else 1.1
                if derive=='color-slot' and color:p['color']=color
                if derive=='color-slot' and not color:return {'action':None,'pending':{'intent':intent,'parameters':p},'reply':'Which color would you prefer?'}
            if derive=='color':
                if not color:return {'action':None,'reply':'Which clothing color would you prefer?'}
                p['color']=color
            if derive=='clothing':
                p['category']=next((c for c in ['blazer','jacket','t-shirt','shirt'] if c in text),'shirt')
                if color:p['color']=color
                if pattern:p['pattern']=pattern
                if 'another' in text or 'next' in text:p['direction']='next'
                if not color and not pattern and 'direction' not in p:return {'action':None,'pending':{'intent':intent,'parameters':p},'reply':'Which color would you prefer?'}
            if derive=='style':
                if color:p['color']=color
                if intent=='apply_grooming':p['slot']='moustache' if re.search('moustache|mustache',text) else 'beard'
                if 'another' in text or 'different' in text:p['direction']='next'
                else:
                    name=re.sub(r'\b(show|me|a|an|try|add|my|please|color)\b',' ',text)
                    if color:name=name.replace(color.lower(),'')
                    p['name']=' '.join(name.split())[:80]
            if derive=='occasion':
                p['occasion']=next((o for o in REGISTRY['occasions'] if o.lower() in text),'Business meeting' if 'meeting' in text else context.occasion if context.occasion in REGISTRY['occasions'] else 'Casual');p['question']=text[:500];p['alternate']='another' in text
            try:return {'action':MirrorAction.model_validate({'intent':intent,'parameters':p}),'reply':None}
            except ValueError:return {'action':None,'reply':'Please specify the item and adjustment.'}
        return {'action':None,'reply':'Try “show a black blazer”, “capture this look”, or ask for an occasion-based outfit.'}
