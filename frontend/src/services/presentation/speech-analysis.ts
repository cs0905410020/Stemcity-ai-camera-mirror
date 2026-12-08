export const DEFAULT_FILLERS={en:['um','uh','actually','basically','like','you know'],hi:['मतलब','तो','वो','हाँ तो','matlab','toh','woh','haan toh','basically','actually']};
export interface SpeechSummary {words:number;fillers:{phrase:string;count:number}[];candidate_fillers:number;repeated_words:number;sentence_length:number|null;sentences:number}
export function analyzeSpeech(text:string,language:'en'|'hi'|'auto',custom?:string[]):SpeechSummary {
  const matches=[...text.toLowerCase().matchAll(/[\p{L}\p{M}\p{N}]+(?:['’][\p{L}\p{M}]+)?/gu)],words=matches.map((m)=>m[0]),dictionary=custom??(language==='en'?DEFAULT_FILLERS.en:language==='hi'?DEFAULT_FILLERS.hi:[...DEFAULT_FILLERS.en,...DEFAULT_FILLERS.hi]);
  const fillers:SpeechSummary['fillers']=[];const candidates=dictionary.map((phrase)=>({phrase,tokens:phrase.toLowerCase().split(/\s+/)})).sort((a,b)=>b.tokens.length-a.tokens.length);let count=0;const used=new Set<number>();
  for(let i=0;i<words.length;i++){if(used.has(i))continue;for(const entry of candidates){if(!entry.tokens.every((token,j)=>words[i+j]===token))continue;const phrase=entry.phrase;const ambiguous=['like','actually','basically','you know','मतलब','तो','वो','matlab','toh','woh'];
      // Ambiguous expressions are only flagged at a sentence start or repeated next
      // to another filler cue; ordinary "I like blue" / meaningful Hindi uses stay unflagged.
      const prefix=text.slice(0,matches[i].index).trimEnd();const atStart=!prefix||/[.!?।]$/.test(prefix);
      if(ambiguous.includes(phrase)&&!atStart&&!['um','uh','मतलब','matlab'].includes(words[i-1]))continue;
      for(let j=0;j<entry.tokens.length;j++)used.add(i+j);const existing=fillers.find((x)=>x.phrase===phrase);if(existing)existing.count++;else fillers.push({phrase,count:1});count++;break;}}
  const sentences=text.trim()?text.split(/[.!?।]+/u).filter((x)=>x.trim()).length:0;
  return {words:words.length,fillers,candidate_fillers:count,repeated_words:words.filter((word,i)=>i>0&&word===words[i-1]).length,sentence_length:sentences?words.length/sentences:null,sentences};
}
export function wordsPerMinute(words:number,speakingSeconds:number){return speakingSeconds>=3&&words>0?words*60/speakingSeconds:null;}
