export function scriptMatch(script:string,transcript:string,confidence:number|null):number|null {
  if(confidence===null||confidence<.75)return null;const tokens=transcript.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu)??[];if(tokens.length<4)return null;
  const scriptTokens=[...script.toLowerCase().matchAll(/[\p{L}\p{M}\p{N}]+/gu)],tail=tokens.slice(-4);const index=scriptTokens.findIndex((_,i)=>tail.every((word,j)=>scriptTokens[i+j]?.[0]===word));if(index<0)return null;const last=scriptTokens[index+3];return (last.index!+last[0].length)/Math.max(1,script.length);
}
