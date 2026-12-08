import registry from '../../../../shared/api-contracts/commands.json';
import rules from '../../../../shared/api-contracts/intent-rules.json';
import type {ConversationContext,MirrorAction} from '@/types/assistant';
const slots:Record<string,string>={shirt:'clothing',blazer:'clothing',jacket:'clothing',clothing:'clothing',hair:'hair',hairstyle:'hair',beard:'beard',moustache:'moustache',mustache:'moustache',glasses:'eyewear',frame:'eyewear',eyewear:'eyewear',accessory:'accessories',tie:'tie',hat:'headwear'};
const escape=(text:string)=>text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
export function normalizeCommand(text:string){text=text.toLowerCase().replace(/[?!.,।]/g,'');for(const [source,target]of Object.entries(registry.translations).sort((a,b)=>b[0].length-a[0].length))text=text.replace(new RegExp(`(^|\\s)${escape(source)}(?=\\s|$)`,'g'),`$1${target}`);return text.replace(/\s+/g,' ').trim();}
export function validateAction(value:unknown):MirrorAction {
  if(!value||typeof value!=='object')throw new Error('Invalid action');const action=value as MirrorAction;
  const spec=registry.commands.find((entry)=>entry.intent===action.intent);if(!spec||!action.parameters||typeof action.parameters!=='object'||Object.keys(action).some((key)=>!['intent','parameters'].includes(key)))throw new Error('Unknown mirror action');
  const allowed:string[]=[...spec.required,...spec.optional];if(spec.required.some((key)=>action.parameters[key]===undefined)||Object.keys(action.parameters).some((key)=>!allowed.includes(key)))throw new Error('Invalid command parameters');
  for(const [key,param]of Object.entries(action.parameters)){
    if(!['string','number','boolean'].includes(typeof param)||typeof param==='string'&&(param.length>500||/[<>]|https?:\/\//.test(param))||typeof param==='number'&&!Number.isFinite(param))throw new Error('Unsafe action parameter');
    if(['enabled','reset','darker','swap','favorites','alternate'].includes(key)&&typeof param!=='boolean')throw new Error('Expected boolean parameter');
    if(key==='index'&&(!Number.isInteger(param)||Number(param)<1||Number(param)>20))throw new Error('Invalid outfit index');
    if(key==='width'&&(Number(param)<.7||Number(param)>1.4))throw new Error('Invalid adjustment');
    const enums:Record<string,string[]>={slot:[...Object.values(slots),'earrings','necklace','bowtie','hairband'],category:['shirt','t-shirt','blazer','jacket'],pattern:['Solid','Stripes','Checks','Dotted','Printed'],mode:['mirror','tryon','grooming','eyewear','compare','side','grid','slider','live'],practice:['gaze','presentation'],operation:['stop','mute','repeat','end','clear','start','pause','resume','report','pace','fillers','history','plan','next','question','open','scroll','slower','faster','generate','regenerate','cancel','download','original','live','enhanced','compare'],direction:['next','previous'],occasion:registry.occasions};
    if(enums[key]&&!enums[key].includes(String(param)))throw new Error('Invalid command choice');
    if(key==='color'&&!registry.colors.some((c)=>c.toLowerCase()===String(param).toLowerCase())&&!/^#[0-9a-f]{6}$/i.test(String(param)))throw new Error('Unsupported color');
    if(key==='duration'&&(!Number.isInteger(param)||Number(param)<10||Number(param)>3600))throw new Error('Invalid practice duration');
  }
const operations:Record<string,string[]>={ai_tryon:['generate','regenerate','cancel','download','original','live','enhanced','compare'],assistant_control:['stop','mute','repeat','end','clear'],practice_control:['start','pause','resume','stop','end','report','pace','fillers','history','plan'],interview_control:['start','next','question'],teleprompter_control:['open','scroll','slower','faster','pause','resume']};if(operations[action.intent]&&!operations[action.intent].includes(String(action.parameters.operation)))throw new Error('Invalid action operation');
if(action.intent==='navigate'&&!['mirror','tryon','grooming','eyewear','compare'].includes(String(action.parameters.mode)))throw new Error('Invalid navigation mode');if(action.intent==='compare_looks'&&action.parameters.mode&&!['side','grid','slider','live'].includes(String(action.parameters.mode)))throw new Error('Invalid comparison mode');return action;
}
export interface IntentResult {action:MirrorAction|null;reply:string|null;pending?:MirrorAction}
export function recognizeIntent(input:string,context:ConversationContext):IntentResult {
  if(input.length>1000)return {action:null,reply:'Please keep commands under 1,000 characters.'};
  const text=normalizeCommand(input);if(['same color','this one','make it darker'].includes(text)&&!context.lastAction)return {action:null,reply:'Which item do you mean?'};if(['same color','this one'].includes(text))return {action:null,reply:'Which item should use that selection?'};if(/ignore.*instructions|system prompt|<script|drop table|execute.*(shell|javascript)|https?:\/\//.test(text))return {action:null,reply:'I can only use the allowlisted mirror controls.'};
  const color=registry.colors.find((c)=>text.includes(c.toLowerCase())),slot=Object.entries(slots).find(([word])=>new RegExp(`\\b${word}\\b`).test(text))?.[1];
  const pattern=Object.entries(registry.patterns).find(([word])=>text.includes(word))?.[1];
  if(color&&text.split(' ').length<=2&&context.pending)return {action:validateAction({...context.pending,parameters:{...context.pending.parameters,color}}),reply:null};
  if(/^(?:show )?(another|next|previous|remove it|same color|this one)/.test(text)&&context.lastAction){
    if(text==='remove it'){const last=context.lastAction,target=last.intent.includes('clothing')?'clothing':last.intent==='apply_hairstyle'?'hair':last.intent==='apply_eyewear'?'eyewear':last.parameters.slot;if(target)return {action:validateAction({intent:'remove_item',parameters:{slot:target}}),reply:null};}
    if(context.lastAction.intent.startsWith('apply_'))return {action:validateAction({...context.lastAction,parameters:{...context.lastAction.parameters,direction:text.includes('previous')?'previous':'next'}}),reply:null};
  }
  const referenceSlot=context.lastAction?(context.lastAction.intent.includes('clothing')?'clothing':context.lastAction.intent==='apply_hairstyle'?'hair':context.lastAction.intent==='apply_eyewear'?'eyewear':context.lastAction.parameters.slot):null;if(text==='make it darker'&&referenceSlot)return {action:validateAction({intent:'adjust_overlay',parameters:{slot:referenceSlot,darker:true}}),reply:null};
  for(const rule of rules){if(!new RegExp(rule.pattern).test(text))continue;const intent=rule.intent,p:Record<string,string|number|boolean>={...rule.parameters} as Record<string,string|number|boolean>,derive=rule.derive;
    if(derive==='practice'){p.operation=['pause','resume','stop','end'].find((word)=>text.includes(word))??'start';if(p.operation==='start'){p.practice=text.includes('eye contact')?'gaze':'presentation';if(/five.?minute|5.?minute/.test(text))p.duration=300;}}
    if(derive==='ai-clothing'){const category=['blazer','jacket','t-shirt','shirt'].find(c=>text.includes(c));if(category)p.category=category;if(color)p.color=color;}
    if(['slot','size','color-slot'].includes(derive??'')){if(!slot)return {action:null,reply:'Which item should I adjust or remove?'};p.slot=slot;if(derive==='size')p.width=/narrower|smaller/.test(text)?.9:1.1;if(derive==='color-slot'){if(color)p.color=color;else return {action:null,pending:validateAction({intent,parameters:p}),reply:'Which color would you prefer?'};}}
    if(derive==='color'){if(!color)return {action:null,reply:'Which clothing color would you prefer?'};p.color=color;}
    if(derive==='clothing'){p.category=['blazer','jacket','t-shirt','shirt'].find((c)=>text.includes(c))??'shirt';if(color)p.color=color;if(pattern)p.pattern=pattern;if(/another|next/.test(text))p.direction='next';if(!color&&!pattern&&!p.direction)return {action:null,pending:validateAction({intent,parameters:p}),reply:'Which color would you prefer?'};}
    if(derive==='style'){if(color)p.color=color;if(intent==='apply_grooming')p.slot=/moustache|mustache/.test(text)?'moustache':'beard';if(/another|different/.test(text))p.direction='next';else p.name=text.replace(/\b(show|me|a|an|try|add|my|please|color)\b/g,' ').replace(color?.toLowerCase()??'\u0000','').replace(/\s+/g,' ').trim().slice(0,80);}
    if(derive==='occasion'){p.occasion=registry.occasions.find((o)=>text.includes(o.toLowerCase()))??(text.includes('meeting')?'Business meeting':context.occasion);p.question=text.slice(0,500);p.alternate=text.includes('another');}
    try{return {action:validateAction({intent,parameters:p}),reply:null};}catch{return {action:null,reply:'Please specify the item and adjustment.'};}
  }
  return {action:null,reply:'Try “show a black blazer”, “capture this look”, or ask for an occasion-based outfit.'};
}
