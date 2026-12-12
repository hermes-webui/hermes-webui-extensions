// Role evidence: strongest cue per role, with independent corroboration below.
const roles = {
  decision: [
    [6, /\b(?:i|we) (?:decided|choose|chose|will stick with|will proceed with)\b|\b(?:the decision is|the safest (?:option|path|approach) is)\b/i],
    [4, /\b(?:i|we)(?:'ll| will| should| must) (?:keep|leave|avoid|use|ship|only|not|preserve|limit|exclude|wait|stop)\b|\b(?:let's|better to) (?:keep|use|avoid|leave|stop|preserve)\b/i],
    [3, /\b(?:we should|i should|i'll|we'll|i will|we will|i need to|we need to|let's|i can)\b/i],
  ],
  finding: [
    [6, /\b(?:root cause|the problem is|the issue is|the reason is|this (?:explains|means|shows|confirms|proves)|turns out|(?:i|we) (?:found|confirmed|verified|discovered|noticed) (?:that|the)|(?:logs?|tests?|review|output|evidence) (?:shows?|confirmed|revealed|indicates?))\b/i],
    [4, /\b(?:because|caused by|due to|fails? (?:when|because|if)|(?:is|are) (?:missing|absent|empty|disabled|unchanged|different|identical|not supported)|does(?:n't| not) (?:support|include|exist|work|match|return|contain)|(?:actually|already) (?:uses?|contains?|has|does|is|exists?)|returns? (?:an? error|nothing)|the (?:difference|key|catch|important part) is)\b/i],
    [3, /\b(?:apparently|looks like|seems like|so (?:that|the|this|we|it)|which means|currently|instead of|only works|we have|i see|can see|but)\b/i],
  ],
  change: [
    [6, /\b(?:switch(?:ed|ing)? (?:over )?to|fall back to|fallback is|go back to|changing course|instead,? (?:i|we)(?:'ll| will| should)|(?:won't|will not) .{3,70}\b(?:instead|rather))\b/i],
    [4, /^(?:instead|rather than|alternatively|on second thought)\b|\b(?:new plan|change of plan)\b/i],
  ],
  risk: [
    [6, /\b(?:blocked (?:on|by|until)|(?:need|needs|requires?|awaiting|until) (?:the user's|your|explicit) (?:approval|confirmation|permission|decision|input)|ask (?:the user|you) (?:whether|if|to)|(?:risk|blocker) (?:is|of)|(?:could|would|will) (?:break|overwrite|delete|leak|lose|corrupt|expose)|cannot proceed|can't proceed)\b/i],
    [4, /\b(?:not (?:safe|allowed|authorized|approved|possible)|(?:can't|cannot) (?:verify|confirm|tell|assume|access|run|use)|would require|need to ask|may fail|might break|waiting (?:on|for)|won't be able to|before (?:continuing|proceeding)|unless (?:the user|we|you))\b/i],
    [3, /\b(?:risk|blocked|permission|approval|uncertain|ambiguous|potentially|concern|missing|unsafe|warning|unavailable|not sure|unable to)\b/i],
  ],
  outcome: [
    [6, /\b(?:all (?:\d+ )?(?:tests?|checks?) pass(?:ed)?|(?:passed|failed) \d+ (?:tests?|checks?)|(?:reduced|increased|improved|dropped|rose|fell) .{0,65}\bby \d|(?:tests?|checks?|build|run) (?:passed|failed|succeeded)|(?:results?|run) (?:showed|produced)|(?:successfully|now) (?:works?|passes?|renders?|starts?|returns?|runs?))\b/i],
    [4, /\b(?:passed|failed|succeeded|completed|fixed|reproduced|resolved|verified|confirmed|reduced|improved|correctly|works now|no (?:errors?|failures?|regressions?))\b/i],
  ],
};
const measurement = /\b\d+(?:\.\d+)?\s*(?:%|×|x\b|(?:ms|s|kb|kib|mb|mib|gb|gib|bytes?|tokens?|seconds?|minutes?|hours?|tests?|checks?|failures?|records?|rows?|[kmb])\b)|\b\d+\s*(?:\/|of|out of)\s*\d+\b/i;
const negative = /\b(?:not|never|no|none|nothing|without|cannot|neither|won't|[a-z]+n't)\b/i;
const committed = /\b(?:i|we)(?:'ll| (?:will|won't|decided|chose|must))\b/i;
const impact = /\b(?:otherwise|which means|so that|as a result|without|(?:only|even) if|the (?:same|only)|rather than|instead of|will therefore|because|unless|still|no longer|but)\b/i;
const speculation = /^(?:(?:okay|ok|hmm|wait|so|well)[,.: ]+)*(?:maybe|perhaps|i (?:wonder|guess|think|suspect)|we could|what if|could (?:it|we)|it (?:might|may|could) be)\b/i;
const routine = /^(?:(?:okay|ok|now|then|first|next|so|also)[,.: ]+)*(?:(?:i|we)(?:'ll|'m going to| (?:will|can|should|need to|have to|am going to))|let (?:me|us)|let's|need to|going to|time to) (?:just |quickly |now )?(?:check|look|read|open|inspect|run|review|try|see|grep|list|write|add|update|test|search|find|print|show|save|edit|create|remove|copy|compare|send|prepare|respond|summarize)\b/i;
const phraseStart = /^(?:[>*-]\s+|\d+[.)]\s+|[“„"'(]+\s*)+/u;
const words = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;
function score(raw) {
  const text=raw.replace(phraseStart,'').replaceAll('’',"'");
  if (/^(?:#{1,6}\s|[`~]{2,}|[[{}])/.test(text)) return;
  const n=text.match(words)?.length ?? 0;
  if(n<5) return;
  const measured=measurement.test(text), neg=negative.test(text), commits=committed.test(text), consequence=impact.test(text);
  let best=0, kind;
  for(const k of Object.keys(roles)) {
    const hit=roles[k].find(([,re])=>re.test(text));
    if(!hit) continue;
    let v=hit[0];
    if(measured && (k==='finding'||k==='outcome')) v+=2;
    if(neg && (k==='finding'||k==='risk')) v++;
    if(commits && (k==='decision'||k==='change')) v++;
    if(consequence) v++;
    if(k==='change' && v>=6) v++; // A strong pivot outranks generic commitment.
    if(k==='risk' && v>=6) v++; // A concrete blocker outranks generic explanation.
    if(k==='outcome' && measured && hit[0]===6) v++;
    if(v>best) {best=v;kind=k;}
  }
  if(!kind) return;
  if(n<8) best--;
  if(n>22) best--;
  if(n>37) best--;
  if(routine.test(text)) best-=3;
  if(speculation.test(text)) best-=2;
  if(/\?[.!?]*[\]”"')]*$/.test(text)) best-=3;
  return {value:best,kind};
}

// A whitespace-confirmed terminal mark, not the current stream's bare final period.
// Work line by line to keep paragraph/fence boundaries independent of sentence scoring.
const terminals=/[.!?]+[”’"'\])]*(?=\s|$)/gu;
const abbreviation=/(?:\b(?:e\.g|i\.e|etc|vs|mr|mrs|ms|dr|prof|no|fig)|\b(?:[a-z]\.)+[a-z])\.$/i;
const stop=new Set('a an the this that these those to of for in on at by with from it is was are were be been being as and or i we you they he she my our your their will ll do does did now just then really basically currently actually so also only'.split(' '));
function fingerprint(text) {
  const plain=text.toLowerCase().replaceAll('’',"'");
  return {tokens:new Set((plain.match(words)??[]).filter(w=>!stop.has(w))), neg:negative.test(plain), numbers:(plain.match(/\d+(?:[.,]\d+)?/g)??[]).join(':')};
}
function duplicate(a,b,similarity) {
  if(a.neg!==b.neg||a.numbers!==b.numbers) return false;
  const large=Math.max(a.tokens.size,b.tokens.size);
  if(large===0) return false;
  let common=0;
  for(const w of a.tokens) if(b.tokens.has(w)) common++;
  return common/large>=similarity && (common>=3||common===large);
}

export function createHighlighter({threshold=6,second=1,override=2,similarity=.8}={}) {
  return function highlight(text) {
    const sealed=[], open=[];
    let offset=0, fence='';
    const seal=()=>{sealed.push(...open.sort((a,b)=>a.start-b.start));open.length=0;};
    for(const line of text.split('\n')) {
      const end=offset+line.length;
      const marker=/^\s*(`{3,}|~{3,})(.*)$/.exec(line);
      if(fence) {
        if(marker&&marker[1][0]===fence[0]&&marker[1].length>=fence.length&&!marker[2].trim()) fence='';
      } else if(marker) {
        seal();fence=marker[1];
      } else if(!line.trim()) {
        seal();
      } else {
        let cursor=0;
        for(const match of line.matchAll(terminals)) {
          const edge=match.index+match[0].length;
          if(offset+edge===text.length) break;
          const chunk=line.slice(cursor,edge);
          if(match[0]==='.'&&abbreviation.test(chunk)) continue;
          const t=chunk.trimStart();
          const start=offset+edge-t.length;
          cursor=edge;
          const info=score(t);
          if(!info||info.value<threshold) continue;
          const fp=fingerprint(t);
          if(sealed.some(x=>duplicate(x.fp,fp,similarity))) continue;
          const same=open.findIndex(x=>duplicate(x.fp,fp,similarity));
          const weakest=open.length===2&&open[0].value>open[1].value?1:0;
          const replace=same>=0?same:open.length===2?weakest:-1;
          if(replace>=0&&info.value<open[replace].value+override) continue;
          if(open.length&&same<0&&info.value<threshold+second) continue;
          const candidate={start,end:offset+edge,fp,...info};
          if(replace>=0) open[replace]=candidate; else open.push(candidate);
        }
      }
      offset=end+1;
    }
    seal();
    return sealed.map(({start,end,kind})=>({start,end,kind}));
  };
}
export const highlight=createHighlighter({threshold:3,second:2,override:2,similarity:.8});
